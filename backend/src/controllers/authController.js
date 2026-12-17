import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { createAdmin, findAdminByUsername } from "../models/Admin.js";

function matchesSetupKey(providedKey, expectedKey) {
  if (!expectedKey || typeof providedKey !== "string") {
    return false;
  }
  const a = Buffer.from(providedKey, "utf8");
  const b = Buffer.from(expectedKey, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

// 1. Register Admin - Requires Setup Key
export const registerAdmin = async (req, res) => {
  try {
    const { username, password, setupKey } = req.body ?? {};

    if (!matchesSetupKey(setupKey, process.env.ADMIN_SETUP_KEY)) {
      return res.status(403).json({
        message: "Invalid Admin setup key",
      });
    }

    const trimmedUsername = typeof username === "string" ? username.trim() : "";

    if (
      trimmedUsername.length < 3 ||
      typeof password !== "string" ||
      password.length < 12
    ) {
      return res.status(400).json({
        message:
          "Username (min 3 characters) and a password of at least 12 characters are required",
      });
    }

    const existingAdmin = await findAdminByUsername(trimmedUsername);
    if (existingAdmin) {
      return res.status(409).json({
        message: "Admin already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const admin = await createAdmin({
      username: trimmedUsername,
      passwordHash: hashedPassword,
    });

    return res.status(201).json({
      message: "Admin registered successfully",
      id: admin.id,
      admin,
    });
  } catch (error) {
    if (error?.code === "23505") {
      return res.status(409).json({
        message: "Admin already exists",
      });
    }
    return res.status(500).json({
      message: "Admin registration failed",
    });
  }
};

// 2. Admin Login
export const loginAdmin = async (req, res) => {
  try {
    const { username, password } = req.body ?? {};

    const trimmedUsername = typeof username === "string" ? username.trim() : "";
    if (!trimmedUsername || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Username and password are required",
      });
    }

    const admin = await findAdminByUsername(trimmedUsername);
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({
        message: "Invalid username or password",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "Authentication configuration is missing",
      });
    }

    const token = jwt.sign(
      {
        id: admin.id,
        username: admin.username,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "4h",
      }
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      admin: {
        id: admin.id,
        username: admin.username,
      },
    });
  } catch {
    return res.status(500).json({
      message: "Login failed",
    });
  }
};
