const { AppError } = require("../utils/errors");

function requiredString(value, label, maxLength = 500) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new AppError(`${label} is required and must be no longer than ${maxLength} characters.`);
  }
  return value.trim();
}

function validEmail(value) {
  const email = requiredString(value, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError("Enter a valid email address.");
  }
  return email;
}

function validObjectId(value, label) {
  const mongoose = require("mongoose");
  if (!mongoose.isValidObjectId(value)) throw new AppError(`${label} is invalid.`);
  return value;
}

module.exports = { requiredString, validEmail, validObjectId };
