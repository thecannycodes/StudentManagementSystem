import {
  findAttendanceByDate,
  upsertAttendanceBatch,
} from "../models/Attendance.js";
import { findExistingStudentIds } from "../models/Student.js";
import { parsePositiveInt } from "./studentController.js";

export function normalizeDateString(rawDate) {
  if (typeof rawDate !== "string") return null;
  const trimmed = rawDate.trim();
  const datePart = trimmed.includes("T") ? trimmed.split("T")[0] : trimmed;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return datePart;
}

// Mark attendance for multiple students
export const markAttendance = async (req, res) => {
  try {
    const { date, records } = req.body ?? {};

    if (!date || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        message: "Date and attendance records are required",
      });
    }

    const normalizedDate = normalizeDateString(date);
    if (!normalizedDate) {
      return res.status(400).json({
        message: "Invalid date. Use YYYY-MM-DD format.",
      });
    }

    const entriesByStudent = new Map();

    for (const record of records) {
      const studentId = parsePositiveInt(record?.studentId);
      if (!studentId || !["Present", "Absent"].includes(record?.status)) {
        return res.status(400).json({
          message: "Each record needs a valid studentId and status (Present or Absent)",
        });
      }
      entriesByStudent.set(studentId, {
        studentId,
        status: record.status,
      });
    }

    const entries = [...entriesByStudent.values()];
    const existingIds = await findExistingStudentIds(
      entries.map((entry) => entry.studentId)
    );

    const missingEntry = entries.find((entry) => !existingIds.has(entry.studentId));
    if (missingEntry) {
      return res.status(400).json({
        message: `Student not found: ${missingEntry.studentId}`,
      });
    }

    await upsertAttendanceBatch({
      date: normalizedDate,
      entries,
      adminId: req.admin?.id ?? null,
    });

    return res.status(200).json({
      message: "Attendance saved successfully",
      date: normalizedDate,
      count: entries.length,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Unable to save attendance",
    });
  }
};

// Get attendance for a particular date
export const getAttendanceByDate = async (req, res) => {
  try {
    const normalizedDate = normalizeDateString(req.query.date);

    if (!normalizedDate) {
      return res.status(400).json({
        message: "A valid date (YYYY-MM-DD) is required",
      });
    }

    const attendance = await findAttendanceByDate(normalizedDate);
    return res.status(200).json(attendance);
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Unable to fetch attendance",
    });
  }
};
