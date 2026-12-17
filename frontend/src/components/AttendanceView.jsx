import React, { useEffect, useMemo, useState } from "react";
import {
  fetchAttendanceByDateRequest,
  getTodayLocalDate,
  saveAttendanceRequest,
} from "../api";
import { CheckIcon, RefreshIcon, SearchIcon } from "./Icons";

export default function AttendanceView({
  token,
  students,
  onUnauthorized,
  onNotify,
  onAttendanceUpdated,
}) {
  const today = getTodayLocalDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("");

  const [savedStatuses, setSavedStatuses] = useState({});
  const [draftStatuses, setDraftStatuses] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function loadAttendance(dateToLoad) {
    if (!token || !dateToLoad) return;
    setLoading(true);
    try {
      const records = await fetchAttendanceByDateRequest(
        token,
        dateToLoad,
        onUnauthorized
      );
      const map = {};
      for (const row of records) {
        const studentId = row.student?.id || row.student?._id;
        if (studentId) {
          map[studentId] = row.status;
        }
      }
      setSavedStatuses(map);
      setDraftStatuses(map);
      if (dateToLoad === today && onAttendanceUpdated) {
        onAttendanceUpdated(records);
      }
    } catch (error) {
      if (error.name !== "UnauthorizedError") {
        onNotify({
          type: "error",
          text: `Failed to load attendance: ${error.message}`,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, token]);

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
            .filter((v) => v !== undefined && v !== null)
            .map(String)
        ),
      ].sort((a, b) => Number(a) - Number(b)),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      if (courseFilter && student.course !== courseFilter) return false;
      if (semesterFilter && String(student.semester) !== String(semesterFilter)) {
        return false;
      }
      if (!term) return true;
      return [student.name, student.rollNumber, student.course]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(term));
    });
  }, [students, search, courseFilter, semesterFilter]);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    let dirtyCount = 0;

    for (const student of students) {
      const id = student.id || student._id;
      const status = draftStatuses[id];
      if (status === "Present") present += 1;
      else if (status === "Absent") absent += 1;
      else unmarked += 1;

      if (draftStatuses[id] !== savedStatuses[id]) {
        dirtyCount += 1;
      }
    }

    const totalMarked = present + absent;
    const rate = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0;
    return { present, absent, unmarked, totalMarked, rate, dirtyCount };
  }, [students, draftStatuses, savedStatuses]);

  function setStudentStatus(studentId, status) {
    setDraftStatuses((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  }

  function markFiltered(status) {
    if (!filteredStudents.length) return;
    setDraftStatuses((prev) => {
      const next = { ...prev };
      for (const student of filteredStudents) {
        const id = student.id || student._id;
        next[id] = status;
      }
      return next;
    });
  }

  async function handleSave() {
    const records = students
      .map((student) => {
        const id = student.id || student._id;
        const status = draftStatuses[id];
        return status ? { studentId: id, status } : null;
      })
      .filter(Boolean);

    if (!records.length) {
      onNotify({
        type: "error",
        text: "Mark at least one student Present or Absent before saving.",
      });
      return;
    }

    setSaving(true);
    try {
      await saveAttendanceRequest(
        token,
        { date: selectedDate, records },
        onUnauthorized
      );
      await loadAttendance(selectedDate);
      onNotify({
        type: "success",
        text: `Saved attendance for ${records.length} student${
          records.length === 1 ? "" : "s"
        } on ${selectedDate}.`,
      });
    } catch (error) {
      if (error.name !== "UnauthorizedError") {
        onNotify({
          type: "error",
          text: `Unable to save attendance: ${error.message}`,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Daily Attendance</h1>
          <p>
            Select a date, toggle Present or Absent for each student, and save
            your roll call.
          </p>
        </div>

        <div className="heading-actions">
          <div className="date-picker-group">
            <input
              type="date"
              className="date-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Attendance date"
            />
            {selectedDate !== today && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSelectedDate(today)}
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadAttendance(selectedDate)}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Reload</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || students.length === 0}
          >
            <CheckIcon size={15} />
            <span>
              {saving
                ? "Saving..."
                : summary.dirtyCount > 0
                  ? `Save Attendance (${summary.dirtyCount})`
                  : "Save Attendance"}
            </span>
          </button>
        </div>
      </div>

      <div className="attendance-summary-grid">
        <div className="summary-tile">
          <span>Present</span>
          <strong className="text-emerald">{summary.present}</strong>
        </div>
        <div className="summary-tile">
          <span>Absent</span>
          <strong className="text-rose">{summary.absent}</strong>
        </div>
        <div className="summary-tile">
          <span>Unmarked</span>
          <strong>{summary.unmarked}</strong>
        </div>
        <div className="summary-tile">
          <span>Attendance Rate</span>
          <strong className="text-indigo">
            {summary.totalMarked > 0 ? `${summary.rate}%` : "—"}
          </strong>
        </div>
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="filter-controls">
            <div className="search-field">
              <SearchIcon size={15} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or roll no..."
                aria-label="Search attendance list"
              />
            </div>

            <select
              className="select-control"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter attendance by course"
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
              onChange={(e) => setSemesterFilter(e.target.value)}
              aria-label="Filter attendance by semester"
            >
              <option value="">All Semesters</option>
              {semesters.map((semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              ))}
            </select>
          </div>

          <div className="bulk-actions">
            <button
              type="button"
              className="btn btn-soft-emerald"
              onClick={() => markFiltered("Present")}
              disabled={filteredStudents.length === 0}
            >
              Mark Filtered Present
            </button>
            <button
              type="button"
              className="btn btn-soft-rose"
              onClick={() => markFiltered("Absent")}
              disabled={filteredStudents.length === 0}
            >
              Mark Filtered Absent
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty-box">
            <p>Loading attendance sheet for {selectedDate}...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="empty-box">
            <strong>No matching students</strong>
            <p>Add students first or adjust your course/semester filters.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Roll No.</th>
                  <th>Student Name</th>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>State</th>
                  <th className="align-right">Mark Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const id = student.id || student._id;
                  const status = draftStatuses[id];
                  const isDirty = draftStatuses[id] !== savedStatuses[id];

                  return (
                    <tr key={id}>
                      <td>
                        <span className="roll-chip">{student.rollNumber}</span>
                      </td>
                      <td className="student-name">{student.name}</td>
                      <td>
                        <span className="course-pill">{student.course}</span>
                      </td>
                      <td>
                        <span className="semester-pill">
                          Sem {student.semester}
                        </span>
                      </td>
                      <td>
                        {isDirty ? (
                          <span className="sync-badge unsaved">Modified</span>
                        ) : savedStatuses[id] ? (
                          <span className="sync-badge saved">Saved</span>
                        ) : (
                          <span className="sync-badge pending">Unmarked</span>
                        )}
                      </td>
                      <td className="align-right">
                        <div
                          className="status-toggle-group"
                          role="group"
                          aria-label={`Attendance for ${student.name}`}
                        >
                          <button
                            type="button"
                            className={`status-pill-btn present ${
                              status === "Present" ? "selected" : ""
                            }`}
                            onClick={() => setStudentStatus(id, "Present")}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            className={`status-pill-btn absent ${
                              status === "Absent" ? "selected" : ""
                            }`}
                            onClick={() => setStudentStatus(id, "Absent")}
                          >
                            Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
