const mongoose = require("mongoose");

const assetSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    resourceType: { type: String, required: true },
    format: { type: String, default: "" }
  },
  { _id: false }
);

const visitorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    company: { type: String, trim: true, maxlength: 120, default: "" },
    photo: { type: assetSchema, default: null },
    idProof: { type: assetSchema, default: null },
    emailVerifiedAt: { type: Date, default: null },
    lastVisitAt: { type: Date, default: null }
  },
  { timestamps: true }
);

visitorSchema.index({ email: 1, phone: 1 });
visitorSchema.index({ name: 1 });
module.exports = mongoose.model("Visitor", visitorSchema);
