import React, { useEffect } from "react";
import { CloseIcon } from "./Icons";

export function StudentFormModal({
  open,
  editingId,
  formData,
  existingCourses = [],
  submitting,
  onChange,
  onClose,
  onSubmit,
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="modal-card"
        onSubmit={onSubmit}
        aria-modal="true"
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <h2>{editingId ? "Edit Student" : "Add New Student"}</h2>
            <p>
              {editingId
                ? "Update student profile and academic details."
                : "Register a new student in Kargil DCPD."}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-fields">
          <div className="field-group">
            <label htmlFor="student-name">Student Name</label>
            <input
              id="student-name"
              placeholder="e.g. Aarav Sharma"
              value={formData.name}
              onChange={(e) => onChange({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="student-roll">Roll Number</label>
              <input
                id="student-roll"
                placeholder="e.g. KARGIL-001"
                value={formData.rollNumber}
                onChange={(e) =>
                  onChange({ ...formData, rollNumber: e.target.value })
                }
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="student-semester">Semester</label>
              <input
                id="student-semester"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 2"
                value={formData.semester}
                onChange={(e) =>
                  onChange({ ...formData, semester: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="student-email">Email Address</label>
            <input
              id="student-email"
              type="email"
              placeholder="e.g. aarav@example.com"
              value={formData.email}
              onChange={(e) => onChange({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="student-course">Course</label>
            <input
              id="student-course"
              list="course-suggestions"
              placeholder="e.g. Computer Science"
              value={formData.course}
              onChange={(e) =>
                onChange({ ...formData, course: e.target.value })
              }
              required
            />
            {existingCourses.length > 0 && (
              <datalist id="course-suggestions">
                {existingCourses.map((course) => (
                  <option key={course} value={course} />
                ))}
              </datalist>
            )}
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting
              ? "Saving..."
              : editingId
                ? "Update Student"
                : "Save Student"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function DeleteConfirmModal({
  student,
  deleting,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!student) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [student, onCancel]);

  if (!student) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal-card modal-compact" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div>
            <h2>Delete Student Record</h2>
            <p>This action cannot be undone.</p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            aria-label="Close confirmation"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <p className="confirm-copy">
          Are you sure you want to remove{" "}
          <strong>{student.name}</strong>{" "}
          (<span className="mono-inline">{student.rollNumber}</span>)? All saved
          attendance records for this student will also be deleted.
        </p>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={deleting}
          >
            {deleting ? "Deleting..." : "Delete Student"}
          </button>
        </div>
      </div>
    </div>
  );
}
