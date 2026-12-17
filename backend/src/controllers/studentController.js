import {
  createStudent as createStudentRecord,
  deleteStudentById,
  findStudentById,
  listStudents,
  updateStudent as updateStudentRecord,
} from "../models/Student.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parsePositiveInt(value) {
  const str = String(value ?? "").trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function validateStudentInput(payload, existing = null) {
  const merged = {
    name: payload?.name !== undefined ? payload.name : existing?.name,
    rollNumber:
      payload?.rollNumber !== undefined
        ? payload.rollNumber
        : existing?.rollNumber,
    email: payload?.email !== undefined ? payload.email : existing?.email,
    course: payload?.course !== undefined ? payload.course : existing?.course,
    semester:
      payload?.semester !== undefined ? payload.semester : existing?.semester,
  };

  const name = typeof merged.name === "string" ? merged.name.trim() : "";
  const rollNumber =
    typeof merged.rollNumber === "string" ? merged.rollNumber.trim() : "";
  const email =
    typeof merged.email === "string" ? merged.email.trim().toLowerCase() : "";
  const course = typeof merged.course === "string" ? merged.course.trim() : "";
  const semester = parsePositiveInt(merged.semester);

  if (!name) {
    return { error: "Student name is required" };
  }
  if (!rollNumber) {
    return { error: "Roll number is required" };
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { error: "A valid email address is required" };
  }
  if (!course) {
    return { error: "Course is required" };
  }
  if (!semester) {
    return { error: "Semester must be a positive whole number" };
  }

  return {
    data: { name, rollNumber, email, course, semester },
  };
}

function getUniqueConflictMessage(error) {
  const target = `${error?.constraint || ""} ${error?.detail || ""}`.toLowerCase();
  if (target.includes("roll_number") || target.includes("rollnumber")) {
    return "A student with this roll number already exists.";
  }
  if (target.includes("email")) {
    return "A student with this email already exists.";
  }
  return "A student with matching unique details already exists.";
}

export const getAllStudents = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const students = await listStudents(search);
    return res.status(200).json(students);
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load students",
    });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid student ID" });
    }

    const student = await findStudentById(id);
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    return res.status(200).json(student);
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch student",
    });
  }
};

export const createStudent = async (req, res) => {
  try {
    const { data, error } = validateStudentInput(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const student = await createStudentRecord(data);
    return res.status(201).json({
      message: "Student added successfully",
      student,
    });
  } catch (error) {
    if (error?.code === "23505") {
      return res.status(409).json({
        message: getUniqueConflictMessage(error),
      });
    }
    return res.status(400).json({
      message: error.message || "Unable to add student",
    });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid student ID" });
    }

    const existing = await findStudentById(id);
    if (!existing) {
      return res.status(404).json({ message: "Student not found" });
    }

    const { data, error } = validateStudentInput(req.body, existing);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const student = await updateStudentRecord(id, data);
    return res.status(200).json({
      message: "Student updated successfully",
      student,
    });
  } catch (error) {
    if (error?.code === "23505") {
      return res.status(409).json({
        message: getUniqueConflictMessage(error),
      });
    }
    return res.status(400).json({
      message: error.message || "Unable to update student",
    });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid student ID" });
    }

    const deleted = await deleteStudentById(id);
    if (!deleted) {
      return res.status(404).json({ message: "Student not found" });
    }

    return res.status(200).json({
      message: "Student deleted successfully",
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message || "Unable to delete student",
    });
  }
};
