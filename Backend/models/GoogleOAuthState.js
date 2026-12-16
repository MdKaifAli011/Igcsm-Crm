import mongoose from "mongoose";

const schema = new mongoose.Schema({
  stateHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  codeVerifier: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("GoogleOAuthState", schema);
