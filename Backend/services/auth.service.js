import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const createToken = (user) => jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

export async function register(data) {
  const user = await User.create(data);
  return { user, accessToken: createToken(user) };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+password");
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new ApiError(401, "Email or password is incorrect");
  }
  return { user, accessToken: createToken(user) };
}
