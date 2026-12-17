import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  createStudent,
  deleteStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
} from "../controllers/studentController.js";

const router = express.Router();

// 1. Add Student - Admin authentication required
router.post("/", authMiddleware, createStudent);

// 2. Get All Students (supports optional ?search=)
router.get("/", getAllStudents);

// 3. Get Student by ID
router.get("/:id", getStudentById);

// 4. Update Student - Admin authentication required
router.put("/:id", authMiddleware, updateStudent);

// 5. Delete Student - Admin authentication required
router.delete("/:id", authMiddleware, deleteStudent);

export default router;
