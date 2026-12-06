const mongoose = require("mongoose");

const visitSchema = new mongoose.Schema(
  {
    visitor: { type: mongoose.Schema.Types.ObjectId, ref: "Visitor", required: true, index: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    visitDate: { type: Date, required: true, index: true },
    purpose: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled", "checked_in", "completed", "expired"],
      default: "pending",
      index: true
    },
    source: { type: String, enum: ["self", "invitation", "walk_in", "staff"], default: "self" },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    checkedOutAt: { type: Date, default: null },
    checkedOutBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    trackingTokenHash: { type: String, select: false },
    trackingExpiresAt: { type: Date, default: null },
    invitation: { type: mongoose.Schema.Types.ObjectId, ref: "Invitation", default: null }
  },
  { timestamps: true }
);

visitSchema.index({ visitDate: 1, status: 1 });
visitSchema.index({ host: 1, visitDate: 1, status: 1 });
visitSchema.index({ trackingTokenHash: 1 }, { sparse: true });
module.exports = mongoose.model("Visit", visitSchema);
