import React, { useMemo } from "react";
import { DownloadIcon, PlusIcon, SearchIcon } from "./Icons";
import StudentTable from "./StudentTable";

function escapeCsvCell(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function StudentsView({
  students,
  loading,
  search,
  onSearchChange,
  courseFilter,
  onCourseFilterChange,
  semesterFilter,
  onSemesterFilterChange,
  onResetFilters,
  onOpenAdd,
  onEditStudent,
  onDeleteStudent,
}) {
  const courses = useMemo(
    () =>
      [...new Set(students.map((s) => s.course).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [students]
  );

  const semesters = useMemo(
    () =>
      [
        ...new Set(
          students
            .map((s) => s.semester)
            .filter((val) => val !== undefined && val !== null)
            .map(String)
        ),
      ].sort((a, b) => Number(a) - Number(b)),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      if (courseFilter && student.course !== courseFilter) {
        return false;
      }
      if (semesterFilter && String(student.semester) !== String(semesterFilter)) {
        return false;
      }
      if (!term) return true;
      return [
        student.name,
        student.rollNumber,
        student.email,
        student.course,
        student.semester,
      ]
        .filter((v) => v !== undefined && v !== null)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [students, search, courseFilter, semesterFilter]);

  const hasActiveFilter = Boolean(
    search.trim() || courseFilter || semesterFilter
  );

  function exportCsv() {
    if (!filteredStudents.length) return;
    const header = ["Roll Number", "Name", "Course", "Email", "Semester"];
    const lines = [
      header.map(escapeCsvCell).join(","),
      ...filteredStudents.map((s) =>
        [s.rollNumber, s.name, s.course, s.email, s.semester]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kargil-dcpd-students.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Student Directory</h1>
          <p>
            Search, filter, update, and export student profiles for Kargil DCPD.
          </p>
        </div>

        <div className="heading-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={exportCsv}
            disabled={filteredStudents.length === 0}
          >
            <DownloadIcon size={15} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAdd}>
            <PlusIcon size={15} />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="toolbar-meta">
            <h3>All Students</h3>
            <p>
              Showing <strong>{filteredStudents.length}</strong> of{" "}
              {students.length} records
            </p>
          </div>

          <div className="filter-controls">
            <div className="search-field">
              <SearchIcon size={15} />
              <input
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search name, roll no, email..."
                aria-label="Search students"
              />
            </div>

            <select
              className="select-control"
              value={courseFilter}
              onChange={(e) => onCourseFilterChange(e.target.value)}
              aria-label="Filter by course"
            >
              <option value="">All Courses</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>

            <select
              className="select-control"
              value={semesterFilter}
              onChange={(e) => onSemesterFilterChange(e.target.value)}
              aria-label="Filter by semester"
            >
              <option value="">All Semesters</option>
              {semesters.map((semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onResetFilters}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="empty-box">
            <p>Loading student records...</p>
          </div>
        ) : (
          <StudentTable
            students={filteredStudents}
            onEdit={onEditStudent}
            onDelete={onDeleteStudent}
          />
        )}
      </div>
    </section>
  );
}
