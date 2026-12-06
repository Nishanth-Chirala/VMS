const Department = require("../models/Department");
const { asyncHandler } = require("../utils/errors");

exports.publicList = asyncHandler(async (_req, res) => {
  const departments = await Department.find({ isActive: true }).select("name").sort({ name: 1 });
  res.json({ departments });
});
