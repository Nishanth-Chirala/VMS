const bcrypt = require("bcryptjs");
const Visitor = require("../models/Visitor");
const Visit = require("../models/Visit");
const User = require("../models/User");
const Invitation = require("../models/Invitation");
const EmailVerification = require("../models/EmailVerification");
const VisitorPass = require("../models/VisitorPass");
const { AppError, asyncHandler } = require("../utils/errors");
const { requiredString, validEmail, validObjectId } = require("../middleware/validate");
const { createOtp, createToken, hashToken } = require("../utils/tokens");
const { sendEmail } = require("../services/emailService");
const { storePrivateFile, pipePrivateFile, deletePrivateFile } = require("../services/fileService");
const { issueVisitorPass } = require("../services/visitService");
const { recordActivity } = require("../utils/audit");
const { canAccessVisit } = require("../utils/visitAccess");
const { assertFileSignature } = require("../middleware/upload");
const env = require("../config/env");
const QRCode = require("qrcode");

function parseVisitDate(value) {
  if (!value) throw new AppError("Enter a valid visit date.");
  const dateOnly = typeof value === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const parsed = dateOnly
    ? new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])))
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new AppError("Enter a valid visit date.");
  if (dateOnly && parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError("Enter a valid visit date.");
  }
  const requested = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (requested < today) throw new AppError("Visit date cannot be in the past.");
  return requested;
}

function visitDateLabel(value) {
  return new Date(value).toISOString().slice(0, 10);
}

async function createVisit({ visitor, host, visitDate, purpose, source, invitation }) {
  const rawTrackingToken = createToken();
  const visit = await Visit.create({
    visitor: visitor._id,
    host: host._id,
    visitDate,
    purpose,
    source,
    invitation: invitation?._id || null,
    trackingTokenHash: hashToken(rawTrackingToken),
    trackingExpiresAt: new Date(Date.now() + env.trackingTokenTtlHours * 60 * 60 * 1000)
  });
  visit.trackingRawToken = rawTrackingToken;
  return visit;
}

exports.requestEmailVerification = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const previous = await EmailVerification.findOne({ email }).select("updatedAt");
  if (previous && Date.now() - previous.updatedAt.getTime() < 60 * 1000) {
    throw new AppError("Please wait a minute before requesting another verification code.", 429);
  }
  const code = createOtp();
  const codeHash = await bcrypt.hash(code, 10);
  await EmailVerification.findOneAndUpdate(
    { email },
    {
      $set: {
        codeHash,
        attempts: 0,
        consumedAt: null,
        expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000)
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await sendEmail({
    to: email,
    subject: "Verify your visitor registration",
    type: "email_verification",
    text: `Your verification code is ${code}. It expires in ${env.otpTtlMinutes} minutes.`
  });
  res.status(202).json({ message: "Verification code sent to your email.", email });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const code = requiredString(req.body.code, "Verification code", 6);
  const name = requiredString(req.body.name, "Name", 120);
  const phone = requiredString(req.body.phone, "Phone", 30);
  const company = typeof req.body.company === "string" ? req.body.company.trim().slice(0, 120) : "";
  const purpose = requiredString(req.body.purpose, "Visit purpose", 500);
  const hostId = validObjectId(req.body.hostId, "Host");
  const visitDate = parseVisitDate(req.body.visitDate);
  const host = await User.findOne({ _id: hostId, role: "employee", isActive: true });
  if (!host) throw new AppError("The selected host is not available.", 404);

  let invitation = null;
  if (req.body.invitationToken) {
    invitation = await Invitation.findOne({
      tokenHash: hashToken(String(req.body.invitationToken)),
      email,
      usedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    });
    if (!invitation) throw new AppError("Invitation is invalid, expired, or already used.", 400);
    if (String(invitation.host) !== String(host._id)) throw new AppError("Invitation host does not match.", 400);
  }

  const verification = await EmailVerification.findOne({
    email,
    consumedAt: null,
    expiresAt: { $gt: new Date() }
  })
    .select("+codeHash");
  if (!verification || verification.attempts >= env.otpMaxAttempts) {
    throw new AppError("Verification code is invalid or expired.", 400);
  }
  if (!(await bcrypt.compare(code, verification.codeHash))) {
    await EmailVerification.updateOne({ _id: verification._id, consumedAt: null }, { $inc: { attempts: 1 } });
    throw new AppError("Verification code is incorrect.", 400);
  }
  let photo = null;
  let idProof = null;
  const uploadedAssets = [];
  const photoFile = req.files?.photo?.[0];
  const idProofFile = req.files?.idProof?.[0];
  if (photoFile) assertFileSignature(photoFile);
  if (idProofFile) assertFileSignature(idProofFile);
  try {
    if (photoFile) {
      photo = await storePrivateFile(photoFile, "visitor-photos");
      uploadedAssets.push(photo);
    }
    if (idProofFile) {
      idProof = await storePrivateFile(idProofFile, "id-proofs");
      uploadedAssets.push(idProof);
    }
  } catch (error) {
    for (const asset of uploadedAssets) await deletePrivateFile(asset);
    throw error;
  }
  if (invitation) {
    const claimed = await Invitation.findOneAndUpdate(
      { _id: invitation._id, usedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { new: true }
    );
    if (!claimed) {
      for (const asset of uploadedAssets) await deletePrivateFile(asset);
      throw new AppError("This invitation has already been used.", 409);
    }
  }
  const consumed = await EmailVerification.findOneAndUpdate(
    { _id: verification._id, consumedAt: null, attempts: { $lt: env.otpMaxAttempts }, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() } },
    { new: true }
  );
  if (!consumed) {
    for (const asset of uploadedAssets) await deletePrivateFile(asset);
    throw new AppError("Verification code is invalid, expired, or already used.", 400);
  }
  const visitor = await Visitor.findOneAndUpdate(
    { email, phone },
    {
      $set: {
        name,
        company,
        emailVerifiedAt: new Date(),
        ...(photo ? { photo } : {}),
        ...(idProof ? { idProof } : {})
      },
      $setOnInsert: { email, phone }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  );
  const visit = await createVisit({
    visitor,
    host,
    visitDate,
    purpose,
    source: invitation ? "invitation" : "self",
    invitation
  });
  await recordActivity(req, "visit.requested", "visit", visit._id, { source: visit.source });
  const trackingUrl = `${env.clientUrl.replace(/\/$/, "")}/track/${encodeURIComponent(visit.trackingRawToken)}`;
  await sendEmail({
    to: visitor.email,
    subject: "Your visitor request was submitted",
    type: "visit_submitted",
    relatedVisit: visit._id,
    text: `Your request is pending host approval. Track it here: ${trackingUrl}`
  });
  await sendEmail({
    to: host.email,
    subject: "A visitor request needs your review",
    type: "host_visit_request",
    relatedVisit: visit._id,
    text: `${visitor.name} has requested a visit for ${visitDate.toLocaleString()}. Sign in to Smart VMS to approve or reject the request.`
  });
  req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
  res.status(201).json({ message: "Email verified. Your visit request is awaiting approval." });
});

exports.listHosts = asyncHandler(async (_req, res) => {
  const hosts = await User.find({ role: "employee", isActive: true })
    .select("name department")
    .populate("department", "name")
    .sort({ name: 1 });
  res.json({ hosts });
});

exports.getInvitation = asyncHandler(async (req, res) => {
  const invitation = await Invitation.findOne({
    tokenHash: hashToken(req.params.token),
    usedAt: null,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  }).populate("host", "name");
  if (!invitation) throw new AppError("Invitation is invalid or expired.", 404);
  res.json({
    invitation: {
      email: invitation.email,
      hostId: invitation.host._id,
      hostName: invitation.host.name,
      expiresAt: invitation.expiresAt
    }
  });
});

exports.trackVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findOne({
    trackingTokenHash: hashToken(req.params.token),
    trackingExpiresAt: { $gt: new Date() }
  })
    .populate("visitor", "name")
    .populate("host", "name department")
    .populate({ path: "host", populate: { path: "department", select: "name" } });
  if (!visit) throw new AppError("Tracking link is invalid or expired.", 404);
  res.json({
    visit: {
      id: visit._id,
      visitor: visit.visitor,
      host: visit.host,
      visitDate: visit.visitDate,
      purpose: visit.purpose,
      status: visit.status,
      rejectionReason: visit.rejectionReason,
      checkedInAt: visit.checkedInAt,
      checkedOutAt: visit.checkedOutAt
    }
  });
});

exports.getVisitorPass = asyncHandler(async (req, res) => {
  const pass = await VisitorPass.findOne({
    tokenHash: hashToken(req.params.token),
    expiresAt: { $gt: new Date() },
    revokedAt: null
  });
  if (!pass) throw new AppError("Visitor pass is invalid or expired.", 404);
  const visit = await Visit.findById(pass.visit).populate("visitor", "name email company").populate("host", "name");
  if (!visit || !["approved", "checked_in"].includes(visit.status)) throw new AppError("This visitor pass is no longer valid.", 400);
  const qrDataUrl = await QRCode.toDataURL(req.params.token, { width: 320, margin: 2 });
  res.json({
    pass: {
      visitor: { name: visit.visitor.name, company: visit.visitor.company },
      host: visit.host,
      visitDate: visit.visitDate,
      purpose: visit.purpose,
      qrDataUrl,
      expiresAt: pass.expiresAt
    }
  });
});

exports.listVisits = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const filter = {};
  if (req.user.role === "employee") filter.host = req.user._id;
  if (req.user.role === "security") {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const tomorrow = new Date(todayStart.getTime() + 86400000);
    filter.visitDate = { $gte: todayStart, $lt: tomorrow };
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.user.role !== "security" && (req.query.from || req.query.to)) {
    filter.visitDate = {};
    if (req.query.from) filter.visitDate.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
    if (req.query.to) filter.visitDate.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }
  if (req.query.search) {
    const regex = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const matches = await Visitor.find({
      $or: [{ name: regex }, { email: regex }, { company: regex }]
    }).select("_id");
    filter.visitor = { $in: matches.map((visitor) => visitor._id) };
  }
  const [visits, total] = await Promise.all([
    Visit.find(filter)
      .sort({ visitDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("visitor", "name email phone company photo idProof")
      .populate("host", "name email")
      .lean(),
    Visit.countDocuments(filter)
  ]);
  const safeVisits = visits.map((visit) => {
    const { photo, idProof, ...visitor } = visit.visitor || {};
    return {
      ...visit,
      visitor: {
        ...visitor,
        hasPhoto: Boolean(photo),
        hasIdProof: Boolean(idProof)
      }
    };
  });
  res.json({ visits: safeVisits, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.createStaffVisit = asyncHandler(async (req, res) => {
  const name = requiredString(req.body.name, "Name", 120);
  const email = validEmail(req.body.email);
  const phone = requiredString(req.body.phone, "Phone", 30);
  const hostId = req.user.role === "employee" ? req.user._id : validObjectId(req.body.hostId, "Host");
  const host = await User.findOne({
    _id: hostId,
    isActive: true,
    role: "employee"
  });
  if (!host) throw new AppError("The selected host is unavailable.", 404);
  const visitor = await Visitor.findOneAndUpdate(
    { email, phone },
    {
      $set: { name, email, phone, company: String(req.body.company || "").slice(0, 120) },
      $setOnInsert: { emailVerifiedAt: new Date() }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const visit = await createVisit({
    visitor,
    host,
    visitDate: parseVisitDate(req.body.visitDate || new Date()),
    purpose: requiredString(req.body.purpose, "Visit purpose", 500),
    source: req.user.role === "security" ? "walk_in" : "staff"
  });
  if (req.user.role === "security") {
    visit.status = "approved";
    visit.approvedBy = req.user._id;
    visit.approvedAt = new Date();
    await visit.save();
    await issueVisitorPass(visit, visitor);
  }
  const trackingUrl = `${env.clientUrl.replace(/\/$/, "")}/track/${encodeURIComponent(visit.trackingRawToken)}`;
  await sendEmail({
    to: visitor.email,
    subject: "A visit has been registered for you",
    type: "visit_submitted",
    relatedVisit: visit._id,
    text: `Your visit is ${visit.status === "approved" ? "approved" : "pending host approval"}. Track its status here: ${trackingUrl}`
  });
  if (String(host._id) !== String(req.user._id)) {
    await sendEmail({
      to: host.email,
      subject: visit.status === "approved" ? "A walk-in visitor has arrived" : "A visitor request needs your review",
      type: "host_visit_request",
      relatedVisit: visit._id,
      text: `${visitor.name} has been registered for a ${visit.status === "approved" ? "walk-in visit" : "visit request"} on ${visitDateLabel(visit.visitDate)}. Sign in to Smart VMS to view the record.`
    });
  }
  await recordActivity(req, "visit.created", "visit", visit._id, { source: visit.source });
  req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
  res.status(201).json({ visit });
});

exports.decideVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id).populate("visitor").populate("host");
  if (!visit) throw new AppError("Visit not found.", 404);
  if (!canAccessVisit(req.user, visit)) throw new AppError("You cannot decide this visit.", 403);
  if (visit.status !== "pending") throw new AppError("Only pending requests can be approved or rejected.", 409);

  const decision = req.body.decision;
  if (!["approved", "rejected"].includes(decision)) throw new AppError("Decision must be approved or rejected.");
  const visitDay = new Date(visit.visitDate);
  const now = new Date();
  if (decision === "approved" && Date.UTC(visitDay.getUTCFullYear(), visitDay.getUTCMonth(), visitDay.getUTCDate()) < Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) {
    throw new AppError("Past visits cannot be approved.", 409);
  }
  const update = {
    status: decision,
    approvedBy: req.user._id,
    approvedAt: new Date(),
    rejectionReason: decision === "rejected" ? String(req.body.reason || "").trim().slice(0, 500) : ""
  };
  const changed = await Visit.findOneAndUpdate(
    { _id: visit._id, status: "pending" },
    { $set: update },
    { new: true }
  );
  if (!changed) throw new AppError("Visit request was already updated.", 409);
  if (decision === "approved") await issueVisitorPass(visit, visit.visitor);
  else {
    await sendEmail({
      to: visit.visitor.email,
      subject: "Your visitor request was not approved",
      type: "visit_rejected",
      relatedVisit: visit._id,
      text: `Your request was rejected.${update.rejectionReason ? ` Reason: ${update.rejectionReason}` : ""}`
    });
  }
  await recordActivity(req, `visit.${decision}`, "visit", visit._id);
  req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
  res.json({ visit: changed });
});

exports.scanPass = asyncHandler(async (req, res) => {
  const token = requiredString(req.body.token, "QR pass token", 512);
  const action = req.body.action;
  if (!["check_in", "check_out"].includes(action)) throw new AppError("Choose check-in or check-out before scanning.");
  const pass = await VisitorPass.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
    revokedAt: null
  });
  if (!pass) throw new AppError("QR pass is invalid, expired, or revoked.", 404);
  const visit = await Visit.findById(pass.visit).populate("visitor", "name email phone company");
  if (!visit) throw new AppError("Visit not found.", 404);
  const visitDay = new Date(visit.visitDate);
  const now = new Date();
  if (
    visitDay.getUTCFullYear() !== now.getUTCFullYear() ||
    visitDay.getUTCMonth() !== now.getUTCMonth() ||
    visitDay.getUTCDate() !== now.getUTCDate()
  ) {
    throw new AppError("This QR pass is not valid for today's date.", 400);
  }

  if (action === "check_in" && visit.status === "approved") {
    const changed = await Visit.findOneAndUpdate(
      { _id: visit._id, status: "approved", checkedInAt: null },
      { $set: { status: "checked_in", checkedInAt: new Date(), checkedInBy: req.user._id } },
      { new: true }
    );
    if (!changed) throw new AppError("This pass has already been scanned.", 409);
    await recordActivity(req, "visit.checked_in", "visit", visit._id);
    req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
    return res.json({ action: "checked_in", visit: changed });
  }
  if (action === "check_out" && visit.status === "checked_in") {
    const changed = await Visit.findOneAndUpdate(
      { _id: visit._id, status: "checked_in", checkedOutAt: null },
      { $set: { status: "completed", checkedOutAt: new Date(), checkedOutBy: req.user._id } },
      { new: true }
    );
    if (!changed) throw new AppError("This pass has already been scanned.", 409);
    await recordActivity(req, "visit.checked_out", "visit", visit._id);
    req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
    return res.json({ action: "checked_out", visit: changed });
  }
  throw new AppError(`Visit cannot be ${action.replace("_", " ")} while ${visit.status}.`, 409);
});

exports.privateDocument = asyncHandler(async (req, res) => {
  if (!["photo", "idProof"].includes(req.params.kind)) throw new AppError("Document type is invalid.");
  const visitor = await Visitor.findById(req.params.id);
  if (!visitor) throw new AppError("Visitor not found.", 404);
  const visitFilter = { visitor: visitor._id };
  if (req.user.role === "employee") visitFilter.host = req.user._id;
  const visit = await Visit.findOne(visitFilter).sort({ visitDate: -1 });
  if (!visit) {
    throw new AppError("You cannot access this visitor's documents.", 403);
  }
  const asset = req.params.kind === "photo" ? visitor.photo : visitor.idProof;
  if (!asset) throw new AppError("Document not found.", 404);
  await pipePrivateFile(asset, res);
});

exports.cancelVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);
  if (!visit) throw new AppError("Visit not found.", 404);
  if (!canAccessVisit(req.user, visit)) throw new AppError("You cannot cancel this visit.", 403);
  if (!["pending", "approved"].includes(visit.status)) {
    throw new AppError("Only pending or approved visits can be cancelled.", 409);
  }
  const cancelled = await Visit.findOneAndUpdate(
    { _id: visit._id, status: { $in: ["pending", "approved"] } },
    { $set: { status: "cancelled" } },
    { new: true }
  );
  if (!cancelled) throw new AppError("Visit could not be cancelled because its status changed.", 409);
  await VisitorPass.findOneAndUpdate({ visit: visit._id }, { $set: { revokedAt: new Date() } });
  await recordActivity(req, "visit.cancelled", "visit", visit._id);
  req.app.get("io").emit("visit:changed", { visitId: visit._id.toString() });
  res.json({ visit: cancelled });
});
