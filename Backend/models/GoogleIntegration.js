import mongoose from "mongoose";

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  tokenCiphertext: { type: String, required: true, select: false },
  scopes: { type: [String], required: true, default: [] },
  connectedAt: { type: Date, required: true, default: Date.now },
  accessTokenExpiresAt: { type: Date, default: null },
  openClawTokenHash: { type: String, select: false, default: null },
  openClawTokenCreatedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

export default mongoose.model("GoogleIntegration", schema);
