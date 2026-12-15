import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import User from "../models/User.js";

async function seedAdmin() {
  await connectDatabase();

  try {
    const existingUser = await User.findOne({ email: env.ADMIN_EMAIL });
    if (existingUser) {
      if (existingUser.role !== "admin") {
        existingUser.role = "admin";
        await existingUser.save();
        console.info(`Promoted ${env.ADMIN_EMAIL} to admin. Existing password was not changed.`);
      } else {
        console.info(`Admin account ${env.ADMIN_EMAIL} already exists. No changes made.`);
      }
      return;
    }

    if (env.ADMIN_PASSWORD.length < 12) {
      throw new Error("Set ADMIN_PASSWORD in Backend/.env to a strong password of at least 12 characters.");
    }

    await User.create({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      role: "admin",
    });
    console.info(`Created the IGCSM admin account for ${env.ADMIN_EMAIL}.`);
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin().catch((error) => {
  console.error("Admin seed failed:", error.message);
  process.exitCode = 1;
});
