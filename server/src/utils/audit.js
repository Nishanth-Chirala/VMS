const ActivityLog = require("../models/ActivityLog");

async function recordActivity(req, action, targetType, targetId = "", metadata = {}) {
  await ActivityLog.create({
    actor: req.user?._id || null,
    action,
    targetType,
    targetId: String(targetId || ""),
    metadata,
    ipAddress: req.ip
  });
}

module.exports = { recordActivity };
