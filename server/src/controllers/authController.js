const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const Department = require("../models/Department");
const StaffRegistration = require("../models/StaffRegistration");
const { AppError, asyncHandler } = require("../utils/errors");
const { validEmail, requiredString, validObjectId } = require("../middleware/validate");
const { sendEmail } = require("../services/emailService");
const env = require("../config/env");
const { createOtp } = require("../utils/tokens");
const { recordActivity } = require("../utils/audit");

function makeJwt(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn
  });
}

exports.login = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const password = requiredString(req.body.password, "Password", 200);
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("Email or password is incorrect.", 401);
  }
  if (user.approvalStatus === "pending") {
    throw new AppError("Your account is waiting for administrator approval.", 403);
  }
  if (user.approvalStatus === "rejected") {
    throw new AppError("Your registration was declined. Submit a new staff registration or contact an administrator.", 403);
  }
  if (!user.isActive) throw new AppError("Email or password is incorrect.", 401);
  res.json({
    token: makeJwt(user),
    user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department }
  });
});

exports.requestStaffSignupCode = asyncHandler(async (req, res) => {
  const name = requiredString(req.body.name, "Name", 120);
  const email = validEmail(req.body.email);
  const password = requiredString(req.body.password, "Password", 200);
  const departmentId = validObjectId(req.body.department, "Department");
  if (password.length < 10) throw new AppError("Password must contain at least 10 characters.");
  if (!(await Department.exists({ _id: departmentId, isActive: true }))) {
    throw new AppError("Selected department is unavailable.", 404);
  }

  const existingUser = await User.findOne({ email });
  if (existingUser && existingUser.approvalStatus !== "rejected") {
    throw new AppError("An account or registration with this email already exists.", 409);
  }
  const existingRegistration = await StaffRegistration.findOne({ email });
  if (existingRegistration && Date.now() - existingRegistration.updatedAt.getTime() < 60 * 1000) {
    throw new AppError("Please wait a minute before requesting another verification code.", 429);
  }

  const code = createOtp();
  await StaffRegistration.findOneAndUpdate(
    { email },
    {
      $set: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        department: departmentId,
        codeHash: await bcrypt.hash(code, 10),
        attempts: 0,
        expiresAt: new Date(Date.now() + env.otpTtlMinutes * 60 * 1000)
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await sendEmail({
    to: email,
    subject: "Verify your Smart VMS staff registration",
    type: "staff_registration_verification",
    text: `Your verification code is ${code}. It expires in ${env.otpTtlMinutes} minutes.`
  });
  res.status(202).json({ message: "Verification code sent to your email.", email });
});

exports.verifyStaffSignupCode = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const code = requiredString(req.body.code, "Verification code", 6);
  if (!/^\d{6}$/.test(code)) throw new AppError("Enter the six-digit verification code.");

  const registration = await StaffRegistration.findOne({
    email,
    attempts: { $lt: env.otpMaxAttempts },
    expiresAt: { $gt: new Date() }
  }).select("+codeHash +passwordHash");
  if (!registration) throw new AppError("Verification code is invalid or expired.", 400);
  if (!(await bcrypt.compare(code, registration.codeHash))) {
    await StaffRegistration.updateOne(
      { _id: registration._id, codeHash: registration.codeHash, attempts: { $lt: env.otpMaxAttempts } },
      { $inc: { attempts: 1 } }
    );
    throw new AppError("Verification code is incorrect.", 400);
  }

  const claimed = await StaffRegistration.findOneAndDelete({
    _id: registration._id,
    codeHash: registration.codeHash,
    attempts: { $lt: env.otpMaxAttempts },
    expiresAt: { $gt: new Date() }
  }).select("+passwordHash");
  if (!claimed) throw new AppError("Verification code is invalid, expired, or already used.", 400);

  let user;
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    if (existingUser.approvalStatus !== "rejected") {
      throw new AppError("An account or registration with this email already exists.", 409);
    }
    user = await User.findOneAndUpdate(
      { _id: existingUser._id, approvalStatus: "rejected" },
      {
        $set: {
          name: claimed.name,
          passwordHash: claimed.passwordHash,
          department: claimed.department,
          role: "employee",
          approvalStatus: "pending",
          isActive: true
        },
        $inc: { tokenVersion: 1 }
      },
      { new: true, runValidators: true }
    );
    if (!user) throw new AppError("This registration has already been updated.", 409);
  } else {
    user = await User.create({
      name: claimed.name,
      email,
      passwordHash: claimed.passwordHash,
      department: claimed.department,
      role: "employee",
      approvalStatus: "pending"
    });
  }

  await recordActivity(req, "staff.registration_requested", "user", user._id, { role: user.role });
  res.status(202).json({ message: "Email verified. Your registration is waiting for administrator approval." });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const email = validEmail(req.body.email);
  const user = await User.findOne({ email, isActive: true });
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    user.passwordResetHash = crypto.createHash("sha256").update(token).digest("hex");
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    await sendEmail({
      to: user.email,
      subject: "Reset your Smart VMS password",
      type: "password_reset",
      text: `Reset your password using this secure link: ${env.clientUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}\nIt expires in 30 minutes.`
    });
  }
  res.json({ message: "If the account exists, a password reset email has been sent." });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const token = requiredString(req.body.token, "Reset token", 256);
  const password = requiredString(req.body.password, "Password", 200);
  if (password.length < 10) throw new AppError("Password must contain at least 10 characters.");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    passwordResetHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() }
  });
  if (!user) throw new AppError("Reset token is invalid or expired.", 400);
  user.passwordHash = await bcrypt.hash(password, 12);
  user.tokenVersion += 1;
  user.passwordResetHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  res.json({ message: "Password updated. You can now sign in." });
});
