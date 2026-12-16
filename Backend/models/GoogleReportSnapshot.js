import mongoose from "mongoose";

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  cacheKey: { type: String, required: true, unique: true },
  source: { type: String, enum: ["search_console", "ga4"], required: true },
  propertyKey: { type: String, required: true },
  reportType: { type: String, required: true },
  parameters: { type: mongoose.Schema.Types.Mixed, required: true },
  result: { type: mongoose.Schema.Types.Mixed, required: true },
  fetchedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, versionKey: false });

schema.index({ userId: 1, fetchedAt: -1 });

export default mongoose.model("GoogleReportSnapshot", schema);
