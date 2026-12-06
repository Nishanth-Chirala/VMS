const Visit = require("../models/Visit");
const VisitorPass = require("../models/VisitorPass");
const ActivityLog = require("../models/ActivityLog");

async function expireOutdatedVisits(io) {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const outdated = await Visit.find({
    visitDate: { $lt: todayStart },
    status: { $in: ["pending", "approved"] }
  }).select("_id");
  if (!outdated.length) return 0;

  const visitIds = outdated.map((visit) => visit._id);
  const result = await Visit.updateMany(
    { _id: { $in: visitIds }, status: { $in: ["pending", "approved"] } },
    { $set: { status: "expired" } }
  );
  if (!result.modifiedCount) return 0;

  await VisitorPass.updateMany(
    { visit: { $in: visitIds }, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  await ActivityLog.create({
    action: "visits.expired",
    targetType: "visit",
    metadata: { count: result.modifiedCount }
  });
  for (const visitId of visitIds) {
    io.emit("visit:changed", { visitId: visitId.toString() });
  }
  return result.modifiedCount;
}

module.exports = { expireOutdatedVisits };
