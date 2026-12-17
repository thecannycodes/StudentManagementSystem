import dotenv from "dotenv";

import { createApp } from "./app.js";
import { getConnectionString, initDatabase } from "./config/db.js";

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    if (!getConnectionString()) {
      throw new Error("DATABASE_URL is missing in environment configuration");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing in environment configuration");
    }

    await initDatabase();
    console.log("PostgreSQL Connected and Schema Verified!");

    const app = createApp();
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Backend Error:", error.message);
    process.exit(1);
  }
}

startServer();
