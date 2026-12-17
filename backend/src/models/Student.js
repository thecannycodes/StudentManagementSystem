import { query } from "../config/db.js";

export function formatStudent(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    rollNumber: row.roll_number,
    email: row.email,
    course: row.course,
    semester: Number(row.semester),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listStudents(search = "") {
  const term = String(search || "").trim();

  if (!term) {
    const result = await query(
      `SELECT id, name, roll_number, email, course, semester, created_at, updated_at
       FROM students
       ORDER BY created_at DESC, id DESC`
    );
    return result.rows.map(formatStudent);
  }

  const pattern = `%${term}%`;
  const result = await query(
    `SELECT id, name, roll_number, email, course, semester, created_at, updated_at
     FROM students
     WHERE name ILIKE $1
        OR roll_number ILIKE $1
        OR email ILIKE $1
        OR course ILIKE $1
        OR CAST(semester AS TEXT) ILIKE $1
     ORDER BY created_at DESC, id DESC`,
    [pattern]
  );
  return result.rows.map(formatStudent);
}

export async function findStudentById(id) {
  const result = await query(
    `SELECT id, name, roll_number, email, course, semester, created_at, updated_at
     FROM students
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return formatStudent(result.rows[0]);
}

export async function createStudent({ name, rollNumber, email, course, semester }) {
  const result = await query(
    `INSERT INTO students (name, roll_number, email, course, semester)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, roll_number, email, course, semester, created_at, updated_at`,
    [name, rollNumber, email, course, semester]
  );
  return formatStudent(result.rows[0]);
}

export async function updateStudent(id, { name, rollNumber, email, course, semester }) {
  const result = await query(
    `UPDATE students
     SET name = $2,
         roll_number = $3,
         email = $4,
         course = $5,
         semester = $6,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, roll_number, email, course, semester, created_at, updated_at`,
    [id, name, rollNumber, email, course, semester]
  );
  return formatStudent(result.rows[0]);
}

export async function deleteStudentById(id) {
  const result = await query(
    `DELETE FROM students
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  return result.rowCount > 0;
}

export async function findExistingStudentIds(ids) {
  const result = await query(
    `SELECT id FROM students WHERE id = ANY($1::int[])`,
    [ids]
  );
  return new Set(result.rows.map((row) => row.id));
}
