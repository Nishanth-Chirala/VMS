const { createToken, hashToken } = require("../utils/tokens");
const { sendEmail } = require("./emailService");
const VisitorPass = require("../models/VisitorPass");
const env = require("../config/env");

function endOfVisitDate(date) {
  const value = new Date(date);
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 23, 59, 59, 999));
}

async function issueVisitorPass(visit, visitor) {
  const rawToken = createToken();
  const expiresAt = endOfVisitDate(visit.visitDate);
  await VisitorPass.findOneAndUpdate(
    { visit: visit._id },
    { tokenHash: hashToken(rawToken), expiresAt, revokedAt: null },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const baseUrl = env.clientUrl.replace(/\/$/, "");
  const qrUrl = `${baseUrl}/pass/${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: visitor.email,
    subject: "Your visitor request is approved",
    type: "visit_approved",
    relatedVisit: visit._id,
    text: `Your visit is approved. Open your visitor pass: ${qrUrl}`
  });
  return rawToken;
}

module.exports = { issueVisitorPass, endOfVisitDate };
