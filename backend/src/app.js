import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { query } from "./config/db.js";
import studentRoutes from "./routes/studentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveFrontendDistDir(env = process.env) {
  if (env.FRONTEND_DIST_PATH) {
    return path.resolve(env.FRONTEND_DIST_PATH);
  }
  return path.resolve(__dirname, "../../frontend/dist");
}

export function createApp(options = {}) {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN;
  app.use(
    cors(
      corsOrigin
        ? {
            origin: corsOrigin.split(",").map((origin) => origin.trim()),
            credentials: true,
          }
        : undefined
    )
  );
  app.use(express.json());

  // Handle malformed JSON request bodies cleanly
  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ message: "Invalid JSON payload" });
    }
    return next(err);
  });

  // Healthcheck for cloud platforms (Render, Docker, etc.)
  app.get("/api/health", async (req, res) => {
    try {
      await query("SELECT 1");
      return res.status(200).json({
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      return res.status(503).json({
        status: "error",
        database: "disconnected",
        message: error.message,
      });
    }
  });

  // API routes
  app.use("/api/auth", authRoutes);
  app.use("/api/students", studentRoutes);
  app.use("/api/attendance", attendanceRoutes);

  // Return JSON 404 for unknown API paths
  app.use("/api", (req, res) => {
    return res.status(404).json({ message: "API endpoint not found" });
  });

  const distDir = options.frontendDistDir ?? resolveFrontendDistDir();
  const indexHtml = path.join(distDir, "index.html");

  if (fs.existsSync(indexHtml)) {
    app.use(express.static(distDir));

    app.get("*", (req, res) => {
      return res.sendFile(indexHtml);
    });
  } else {
    app.get("/", (req, res) => {
      return res.json({
        message: "Student Management System Backend is Running!",
      });
    });
  }

  return app;
}
