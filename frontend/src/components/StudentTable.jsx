import React from "react";
import { EditIcon, TrashIcon } from "./Icons";

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function StudentTable({
  students,
  onEdit,
  onDelete,
  compact = false,
  emptyTitle = "No student records found",
  emptySubtitle = "Try adjusting your search or add a new student record.",
}) {
  if (!students.length) {
    return (
      <div className="empty-box">
        <strong>{emptyTitle}</strong>
        <p>{emptySubtitle}</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Roll No.</th>
            <th>Student</th>
            <th>Course</th>
            <th>Email</th>
            <th>Semester</th>
            {!compact && <th className="align-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => {
            const key = student.id || student._id || student.rollNumber;
            return (
              <tr key={key}>
                <td>
                  <span className="roll-chip">{student.rollNumber}</span>
                </td>
                <td>
                  <div className="student-cell">
                    <span className="student-avatar">
                      {getInitials(student.name)}
                    </span>
                    <span className="student-name">{student.name}</span>
                  </div>
                </td>
                <td>
                  <span className="course-pill">{student.course}</span>
                </td>
                <td className="muted-cell">
                  <a href={`mailto:${student.email}`} className="email-link">
                    {student.email}
                  </a>
                </td>
                <td>
                  <span className="semester-pill">Sem {student.semester}</span>
                </td>
                {!compact && (
                  <td className="align-right">
                    <div className="action-buttons">
                      <button
                        type="button"
                        className="icon-action-btn edit"
                        onClick={() => onEdit(student)}
                        title={`Edit ${student.name}`}
                      >
                        <EditIcon size={14} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="icon-action-btn delete"
                        onClick={() => onDelete(student)}
                        title={`Delete ${student.name}`}
                      >
                        <TrashIcon size={14} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
