const jwt = require("jsonwebtoken");
const env = require("../config/env");
const User = require("../models/User");
const { AppError, asyncHandler } = require("../utils/errors");

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new AppError("Authentication required.", 401);

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError("Session is invalid or expired. Please sign in again.", 401);
  }

  const user = await User.findById(payload.sub).select("_id name email role department approvalStatus isActive tokenVersion");
  if (!user || !user.isActive) throw new AppError("This account is unavailable.", 401);
  if (user.approvalStatus !== "approved") throw new AppError("This account is not approved.", 403);
  if ((payload.tokenVersion || 0) !== user.tokenVersion) {
    throw new AppError("Session is no longer valid. Please sign in again.", 401);
  }
  req.user = user;
  next();
});

function allowRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to perform this action.", 403));
    }
    next();
  };
}

module.exports = { authenticate, allowRoles };
