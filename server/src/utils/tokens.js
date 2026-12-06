const crypto = require("crypto");

function createToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function hashToken(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function createOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

module.exports = { createToken, hashToken, createOtp };
