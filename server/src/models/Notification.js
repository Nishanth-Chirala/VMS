const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    type: { type: String, required: true },
    subject: { type: String, required: true },
    sentAt: { type: Date, default: null },
    error: { type: String, default: "" },
    relatedVisit: { type: mongoose.Schema.Types.ObjectId, ref: "Visit", default: null }
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1 });
module.exports = mongoose.model("Notification", notificationSchema);
