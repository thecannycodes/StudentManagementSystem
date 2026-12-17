import { query } from "../config/db.js";

export function formatAdmin(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findAdminByUsername(username) {
  const result = await query(
    `SELECT id, username, password, created_at, updated_at
     FROM admins
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [username.trim()]
  );
  return result.rows[0] || null;
}

export async function createAdmin({ username, passwordHash }) {
  const result = await query(
    `INSERT INTO admins (username, password)
     VALUES ($1, $2)
     RETURNING id, username, created_at, updated_at`,
    [username.trim(), passwordHash]
  );
  return formatAdmin(result.rows[0]);
}

export async function countAdmins() {
  const result = await query(`SELECT COUNT(*)::int AS total FROM admins`);
  return result.rows[0]?.total ?? 0;
}
