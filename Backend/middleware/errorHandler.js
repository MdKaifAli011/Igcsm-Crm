import mongoose from "mongoose";
import { ZodError } from "zod";
import { ApiError } from "../utils/ApiError.js";

export function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, next) {
  let status = error.statusCode || 500;
  let message = error.message || "Internal server error";
  let details = error.details;
  if (error instanceof ZodError) {
    status = 400;
    message = "Request validation failed";
    details = error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
  } else if (error instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = "Database validation failed";
    details = Object.values(error.errors).map(({ path, message: issueMessage }) => ({ path, message: issueMessage }));
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid value for ${error.path}`;
  } else if (error.code === 11000) {
    status = 409;
    message = "A record with this value already exists";
    details = error.keyValue;
  }
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: {
      message: status >= 500 && process.env.NODE_ENV === "production" ? "Internal server error" : message,
      ...(details ? { details } : {}),
    },
  });
}
