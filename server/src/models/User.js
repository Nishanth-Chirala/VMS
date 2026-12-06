const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["admin", "employee", "security"],
      required: true,
      default: "employee"
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: true,
      default: "approved"
    },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    passwordResetHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });
module.exports = mongoose.model("User", userSchema);
