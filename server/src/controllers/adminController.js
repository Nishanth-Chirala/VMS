const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Department = require("../models/Department");
const Visit = require("../models/Visit");
const Visitor = require("../models/Visitor");
const ActivityLog = require("../models/ActivityLog");
const Invitation = require("../models/Invitation");
const VisitorPass = require("../models/VisitorPass");
const { AppError, asyncHandler } = require("../utils/errors");
const { requiredString, validEmail, validObjectId } = require("../middleware/validate");
const { createToken, hashToken } = require("../utils/tokens");
const { recordActivity } = require("../utils/audit");
const { sendEmail } = require("../services/emailService");
const { deletePrivateFile } = require("../services/fileService");
const env = require("../config/env");
const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");

exports.dashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const tomorrow = new Date(todayStart);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const baseFilter = req.user.role === "employee"
    ? { host: req.user._id }
    : req.user.role === "security"
      ? { visitDate: { $gte: todayStart, $lt: tomorrow } }
      : {};
  const todayFilter = { ...baseFilter, visitDate: { $gte: todayStart, $lt: tomorrow } };
  const [total, pending, today, checkedIn, statuses, recentVisits] = await Promise.all([
    Visit.countDocuments(baseFilter),
    Visit.countDocuments({ ...baseFilter, status: "pending" }),
    Visit.countDocuments(todayFilter),
    Visit.countDocuments({ ...baseFilter, status: "checked_in" }),
    Visit.aggregate([
      { $match: { ...baseFilter, visitDate: { $gte: new Date(todayStart.getTime() - 6 * 86400000), $lt: tomorrow } } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: "%Y-%m-%d", date: "$visitDate" } },
            status: "$status"
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { "_id.day": 1 } }
    ]),
    Visit.find(baseFilter)
      .sort({ createdAt: -1 })
      .limit(8)
      .populate("visitor", "name company")
      .populate("host", "name")
      .lean()
  ]);
  res.json({ stats: { total, pending, today, checkedIn }, chart: statuses, recentVisits });
});

exports.listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find()
    .select("name email role approvalStatus department isActive createdAt")
    .populate("department", "name")
    .sort({ name: 1 });
  res.json({ users });
});

exports.createUser = asyncHandler(async (req, res) => {
  const name = requiredString(req.body.name, "Name", 120);
  const email = validEmail(req.body.email);
  const password = requiredString(req.body.password, "Password", 200);
  if (password.length < 10) throw new AppError("Password must contain at least 10 characters.");
  const role = req.body.role;
  if (!["admin", "security"].includes(role)) {
    throw new AppError("Employee accounts must register and be approved by an administrator.");
  }
  let department = null;
  if (req.body.department) {
    department = validObjectId(req.body.department, "Department");
    if (!(await Department.exists({ _id: department, isActive: true }))) {
      throw new AppError("Selected department is unavailable.", 404);
    }
  }
  if (role === "employee" && !department) throw new AppError("Employees must belong to a department.");
  if (await User.exists({ email })) throw new AppError("An account with this email already exists.", 409);
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role,
    department
  });
  await recordActivity(req, "user.created", "user", user._id, { role });
  res.status(201).json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department }
  });
});

exports.updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError("Staff member not found.", 404);
  const nextRole = req.body.role === undefined ? user.role : req.body.role;
  if (req.body.isActive !== undefined && typeof req.body.isActive !== "boolean") {
    throw new AppError("Account status must be a boolean.");
  }
  const nextActive = req.body.isActive === undefined ? user.isActive : Boolean(req.body.isActive);
  const removingAdmin = user.role === "admin" && (nextRole !== "admin" || !nextActive);
  if (removingAdmin && (await User.countDocuments({ role: "admin", isActive: true })) <= 1) {
    throw new AppError("The last active administrator cannot be deactivated or demoted.", 409);
  }
  if (String(user._id) === String(req.user._id) && (nextRole !== "admin" || !nextActive)) {
    throw new AppError("You cannot deactivate or demote your own administrator account.", 400);
  }
  if (req.body.name !== undefined) user.name = requiredString(req.body.name, "Name", 120);
  if (req.body.role !== undefined) {
    if (!["admin", "employee", "security"].includes(req.body.role)) throw new AppError("Select a valid staff role.");
    user.role = req.body.role;
  }
  if (req.body.department !== undefined) {
    user.department = req.body.department ? validObjectId(req.body.department, "Department") : null;
  }
  if (user.department && !(await Department.exists({ _id: user.department, isActive: true }))) {
    throw new AppError("Selected department is unavailable.", 404);
  }
  if (user.role === "employee" && !user.department) throw new AppError("Employees must belong to a department.");
  if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
  await user.save();
  await recordActivity(req, "user.updated", "user", user._id, { role: user.role, isActive: user.isActive });
  res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department, isActive: user.isActive } });
});

exports.reviewStaffRegistration = asyncHandler(async (req, res) => {
  const { decision } = req.body;
  if (!["approve", "reject"].includes(decision)) {
    throw new AppError("Choose whether to approve or reject this registration.");
  }
  const user = await User.findOne({
    _id: req.params.id,
    role: "employee",
    approvalStatus: "pending"
  });
  if (!user) throw new AppError("Pending staff registration not found.", 404);
  if (decision === "approve" && !(await Department.exists({ _id: user.department, isActive: true }))) {
    throw new AppError("The selected department is no longer available. Ask the employee to register again with an active department.", 409);
  }

  user.approvalStatus = decision === "approve" ? "approved" : "rejected";
  user.isActive = decision === "approve";
  user.tokenVersion += 1;
  await user.save();
  await recordActivity(req, decision === "approve" ? "staff.registration_approved" : "staff.registration_rejected", "user", user._id);
  res.json({
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      approvalStatus: user.approvalStatus,
      isActive: user.isActive
    }
  });
});

exports.listDepartments = asyncHandler(async (_req, res) => {
  const departments = await Department.find().sort({ name: 1 });
  res.json({ departments });
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const name = requiredString(req.body.name, "Department name", 100);
  if (await Department.exists({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") })) {
    throw new AppError("A department with this name already exists.", 409);
  }
  const department = await Department.create({
    name,
    description: String(req.body.description || "").trim().slice(0, 500)
  });
  await recordActivity(req, "department.created", "department", department._id);
  res.status(201).json({ department });
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new AppError("Department not found.", 404);
  if (req.body.name !== undefined) department.name = requiredString(req.body.name, "Department name", 100);
  if (req.body.description !== undefined) department.description = String(req.body.description).trim().slice(0, 500);
  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== "boolean") throw new AppError("Department status must be a boolean.");
    department.isActive = req.body.isActive;
  }
  await department.save();
  await recordActivity(req, "department.updated", "department", department._id);
  res.json({ department });
});

exports.createInvitation = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const hostId = req.user.role === "employee" ? req.user._id : validObjectId(req.body.hostId, "Host");
  const host = await User.findOne({ _id: hostId, role: "employee", isActive: true });
  if (!host) throw new AppError("The selected host is unavailable.", 404);
  const rawToken = createToken();
  const expiresAt = new Date(Date.now() + Math.min(Math.max(Number(req.body.expiresInHours) || 72, 1), 168) * 3600000);
  const invitation = await Invitation.create({
    tokenHash: hashToken(rawToken),
    email,
    host: host._id,
    createdBy: req.user._id,
    expiresAt
  });
  const url = `${env.clientUrl.replace(/\/$/, "")}/register?invite=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: email,
    subject: "You are invited to register a visit",
    type: "visitor_invitation",
    text: `${host.name} invited you to register a visit: ${url}\nThis invitation expires ${expiresAt.toLocaleString()}.`
  });
  await recordActivity(req, "invitation.created", "invitation", invitation._id);
  res.status(201).json({ invitation: { email, url, expiresAt } });
});

exports.listActivity = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const [logs, total] = await Promise.all([
    ActivityLog.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("actor", "name email role")
      .lean(),
    ActivityLog.countDocuments()
  ]);
  res.json({ logs, pagination: { page, limit, total } });
});

function visitReportQuery(req) {
  const filter = {};
  if (req.query.from || req.query.to) {
    filter.visitDate = {};
    if (req.query.from) filter.visitDate.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
    if (req.query.to) filter.visitDate.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }
  if (req.query.status) filter.status = req.query.status;
  return filter;
}

function spreadsheetText(value) {
  const text = String(value || "");
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

async function reportRows(req) {
  return Visit.find(visitReportQuery(req))
    .sort({ visitDate: -1 })
    .limit(10000)
    .populate("visitor", "name email phone company")
    .populate("host", "name email")
    .lean();
}

exports.exportExcel = asyncHandler(async (req, res) => {
  const visits = await reportRows(req);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Visits");
  sheet.columns = [
    { header: "Visitor", key: "visitor", width: 24 },
    { header: "Email", key: "email", width: 30 },
    { header: "Phone", key: "phone", width: 18 },
    { header: "Company", key: "company", width: 24 },
    { header: "Host", key: "host", width: 24 },
    { header: "Visit date", key: "visitDate", width: 22 },
    { header: "Purpose", key: "purpose", width: 36 },
    { header: "Status", key: "status", width: 18 }
  ];
  for (const visit of visits) {
    sheet.addRow({
      visitor: spreadsheetText(visit.visitor?.name),
      email: spreadsheetText(visit.visitor?.email),
      phone: spreadsheetText(visit.visitor?.phone),
      company: spreadsheetText(visit.visitor?.company),
      host: spreadsheetText(visit.host?.name),
      visitDate: visit.visitDate.toISOString().slice(0, 10),
      purpose: spreadsheetText(visit.purpose),
      status: spreadsheetText(visit.status)
    });
  }
  sheet.getRow(1).font = { bold: true };
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="visitor-report.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

exports.exportPdf = asyncHandler(async (req, res) => {
  const visits = await reportRows(req);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'attachment; filename="visitor-report.pdf"');
  const doc = new PDFDocument({ margin: 40, size: "A4" });
  doc.pipe(res);
  doc.fontSize(20).text("Visitor report");
  doc.moveDown();
  doc.fontSize(9).text(`Generated ${new Date().toLocaleString()} · ${visits.length} records`);
  doc.moveDown();
  for (const visit of visits) {
    const row = `${visit.visitor?.name || "Unknown"} · ${visit.visitDate.toISOString().slice(0, 10)} · ${visit.status}`;
    doc.fontSize(11).text(row, { continued: false });
    doc.fontSize(9).fillColor("#555").text(`Host: ${visit.host?.name || "—"} | Purpose: ${visit.purpose}`);
    doc.fillColor("#000").moveDown(0.6);
    if (doc.y > 730) doc.addPage();
  }
  doc.end();
});

exports.importVisits = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Choose an Excel workbook to import.");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(req.file.buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) throw new AppError("The workbook has no visit rows.");
  const headers = sheet.getRow(1).values;
  const col = (name) => headers.findIndex((value, index) => index > 0 && String(value || "").trim().toLowerCase() === name);
  for (const name of ["name", "email", "phone", "host email", "visit date", "purpose"]) {
    if (col(name) < 1) throw new AppError(`Missing required column: ${name}`);
  }
  const users = await User.find({ role: "employee", isActive: true }).select("_id email");
  const hostByEmail = new Map(users.map((user) => [user.email.toLowerCase(), user]));
  const errors = [];
  let imported = 0;
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    if (!row.getCell(col("email")).text.trim()) continue;
    try {
      const email = validEmail(row.getCell(col("email")).text);
      const host = hostByEmail.get(row.getCell(col("host email")).text.trim().toLowerCase());
      if (!host) throw new Error("Host email does not match an active employee.");
      const dateValue = row.getCell(col("visit date")).value;
      const parsedDate = dateValue instanceof Date ? dateValue : new Date(String(dateValue));
      if (Number.isNaN(parsedDate.getTime())) throw new Error("Visit date is invalid.");
      const visitDate = new Date(Date.UTC(parsedDate.getUTCFullYear(), parsedDate.getUTCMonth(), parsedDate.getUTCDate()));
      const now = new Date();
      const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      if (visitDate.getTime() < todayStart) throw new Error("Visit date cannot be in the past.");
      const visitor = await Visitor.findOneAndUpdate(
        { email, phone: row.getCell(col("phone")).text.trim() },
        {
          $set: {
            name: requiredString(row.getCell(col("name")).text, "Name", 120),
            email,
            phone: requiredString(row.getCell(col("phone")).text, "Phone", 30)
          }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      await Visit.create({
        visitor: visitor._id,
        host: host._id,
        visitDate,
        purpose: requiredString(row.getCell(col("purpose")).text, "Purpose", 500),
        source: "staff"
      });
      imported += 1;
    } catch (error) {
      errors.push({ row: rowNumber, message: error.message });
    }
  }
  await recordActivity(req, "visits.imported", "visit", "", { imported, rejected: errors.length });
  res.json({ imported, errors });
});

exports.purgeExpiredVisitors = asyncHandler(async (req, res) => {
  const retentionDays = Math.min(Math.max(Number(req.body.retentionDays) || 365, 30), 3650);
  const cutoff = new Date(Date.now() - retentionDays * 86400000);
  const oldVisits = await Visit.find({ visitDate: { $lt: cutoff }, status: { $in: ["completed", "rejected", "cancelled", "expired"] } })
    .select("_id visitor");
  const visitIds = oldVisits.map((visit) => visit._id);
  const visitorIds = [...new Set(oldVisits.map((visit) => String(visit.visitor)))];
  if (!visitIds.length) return res.json({ visitsDeleted: 0, visitorsDeleted: 0 });
  const remaining = await Visit.distinct("visitor", {
    visitor: { $in: visitorIds },
    _id: { $nin: visitIds }
  });
  const remainingIds = new Set(remaining.map(String));
  const orphaned = visitorIds.filter((id) => !remainingIds.has(id));
  const visitorsToDelete = await Visitor.find({ _id: { $in: orphaned } }).select("photo idProof");
  for (const visitor of visitorsToDelete) {
    if (visitor.photo) await deletePrivateFile(visitor.photo);
    if (visitor.idProof) await deletePrivateFile(visitor.idProof);
  }
  await VisitorPass.deleteMany({ visit: { $in: visitIds } });
  await Visit.deleteMany({ _id: { $in: visitIds } });
  await Visitor.deleteMany({ _id: { $in: orphaned } });
  await recordActivity(req, "retention.purge", "visit", "", { retentionDays, visitsDeleted: visitIds.length });
  res.json({ visitsDeleted: visitIds.length, visitorsDeleted: orphaned.length });
});
