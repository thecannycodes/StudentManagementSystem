import { getPool, query } from "../config/db.js";

export function formatAttendanceRow(row) {
  return {
    id: row.id,
    _id: row.id,
    date: row.attendance_date,
    status: row.status,
    markedBy: row.marked_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    student: {
      id: row.student_id,
      _id: row.student_id,
      name: row.student_name,
      rollNumber: row.student_roll_number,
      course: row.student_course,
      semester: Number(row.student_semester),
    },
  };
}

export async function upsertAttendanceBatch({ date, entries, adminId }) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const studentIds = entries.map((entry) => entry.studentId);
    const dates = entries.map(() => date);
    const statuses = entries.map((entry) => entry.status);
    const markedBys = entries.map(() => adminId ?? null);

    await client.query(
      `INSERT INTO attendance (student_id, attendance_date, status, marked_by)
       SELECT * FROM UNNEST($1::int[], $2::date[], $3::text[], $4::int[])
       ON CONFLICT (student_id, attendance_date)
       DO UPDATE SET
         status = EXCLUDED.status,
         marked_by = EXCLUDED.marked_by,
         updated_at = NOW()`,
      [studentIds, dates, statuses, markedBys]
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findAttendanceByDate(date) {
  const result = await query(
    `SELECT
       a.id,
       TO_CHAR(a.attendance_date, 'YYYY-MM-DD') AS attendance_date,
       a.status,
       a.marked_by,
       a.created_at,
       a.updated_at,
       s.id AS student_id,
       s.name AS student_name,
       s.roll_number AS student_roll_number,
       s.course AS student_course,
       s.semester AS student_semester
     FROM attendance a
     INNER JOIN students s ON s.id = a.student_id
     WHERE a.attendance_date = $1::date
     ORDER BY s.roll_number ASC, s.name ASC`,
    [date]
  );

  return result.rows.map(formatAttendanceRow);
}
