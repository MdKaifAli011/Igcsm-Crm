import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ["admin", "member"], default: "member" },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });

schema.pre("save", async function hashPassword() {
  if (this.isModified("password")) this.password = await bcrypt.hash(this.password, 12);
});
schema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};
schema.set("toJSON", { transform(_doc, value) { delete value.password; return value; } });

export default mongoose.model("User", schema);
