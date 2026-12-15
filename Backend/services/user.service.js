import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";

export async function getCurrentUser(id) {
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, "User not found");
  return user;
}

export async function updateCurrentUser(id, data) {
  const user = await User.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, "User not found");
  return user;
}
