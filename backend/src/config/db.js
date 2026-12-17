import pg from "pg";

const { Pool } = pg;

let pool = null;

/**
 * Determine the appropriate SSL configuration for a PostgreSQL connection URL.
 * Supports local dev, Docker Compose, Render internal URLs (no SSL), and
 * external managed Postgres hosts like Neon, Supabase, or Render external URLs.
 */
export function resolveSslConfig(connectionString, env = process.env) {
  if (env.DATABASE_SSL === "true") {
    return { rejectUnauthorized: false };
  }
  if (env.DATABASE_SSL === "false") {
    return false;
  }

  try {
    const parsed = new URL(connectionString);
    const sslmode = (parsed.searchParams.get("sslmode") || "").toLowerCase();

    if (sslmode === "disable") {
      return false;
    }
    if (["require", "verify-ca", "verify-full"].includes(sslmode)) {
      return { rejectUnauthorized: false };
    }

    const host = (parsed.hostname || "").toLowerCase();
    const isLocalOrInternal =
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      !host.includes(".") ||
      host.endsWith(".render.internal");

    return isLocalOrInternal ? false : { rejectUnauthorized: false };
  } catch {
    return false;
  }
}

export function getConnectionString(env = process.env) {
  return env.DATABASE_URL || env.POSTGRES_URL || "";
}

export function getPool() {
  if (!pool) {
    const connectionString = getConnectionString();
    if (!connectionString) {
      throw new Error("DATABASE_URL is missing in environment configuration");
    }

    pool = new Pool({
      connectionString,
      ssl: resolveSslConfig(connectionString),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }
  return pool;
}

export function setPool(customPool) {
  pool = customPool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function initDatabase(dbPool = getPool()) {
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      roll_number TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      course TEXT NOT NULL,
      semester INTEGER NOT NULL CHECK (semester >= 1),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      attendance_date DATE NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Present', 'Absent')),
      marked_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT attendance_student_date_unique UNIQUE (student_id, attendance_date)
    );

    CREATE INDEX IF NOT EXISTS idx_students_created_at ON students (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance (attendance_date);
  `);
}

export async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
