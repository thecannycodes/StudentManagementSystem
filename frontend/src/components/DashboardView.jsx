import React, { useMemo } from "react";
import {
  AttendanceIcon,
  BookIcon,
  LayersIcon,
  PlusIcon,
  RefreshIcon,
  StudentsIcon,
} from "./Icons";
import StudentTable from "./StudentTable";

export default function DashboardView({
  admin,
  students,
  todayAttendance,
  loading,
  onRefresh,
  onOpenAdd,
  onNavigate,
  onFilterCourse,
  onFilterSemester,
  onEditStudent,
  onDeleteStudent,
}) {
  const courseCounts = useMemo(() => {
    const counts = new Map();
    for (const student of students) {
      if (!student.course) continue;
      counts.set(student.course, (counts.get(student.course) || 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [students]);

  const semesterCounts = useMemo(() => {
    const counts = new Map();
    for (const student of students) {
      if (student.semester === undefined || student.semester === null) continue;
      const sem = String(student.semester);
      counts.set(sem, (counts.get(sem) || 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => Number(a.name) - Number(b.name));
  }, [students]);

  const attendanceStats = useMemo(() => {
    const present = todayAttendance.filter((r) => r.status === "Present").length;
    const totalMarked = todayAttendance.length;
    const rate = totalMarked > 0 ? Math.round((present / totalMarked) * 100) : null;
    return { present, totalMarked, rate };
  }, [todayAttendance]);

  return (
    <section className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Academic Overview</h1>
          <p>
            Welcome back, <strong>{admin}</strong>. Here is the live snapshot of
            Kargil DCPD student records.
          </p>
        </div>

        <div className="heading-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>{loading ? "Syncing..." : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate("attendance")}
          >
            <AttendanceIcon size={15} />
            <span>Mark Attendance</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAdd}>
            <PlusIcon size={15} />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-icon indigo">
            <StudentsIcon size={20} />
          </div>
          <div className="stat-body">
            <span className="stat-label">Total Students</span>
            <strong className="stat-value">{students.length}</strong>
            <small className="stat-sub">Registered student records</small>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon violet">
            <BookIcon size={20} />
          </div>
          <div className="stat-body">
            <span className="stat-label">Active Courses</span>
            <strong className="stat-value">{courseCounts.length}</strong>
            <small className="stat-sub">Distinct academic programs</small>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon amber">
            <LayersIcon size={20} />
          </div>
          <div className="stat-body">
            <span className="stat-label">Semesters</span>
            <strong className="stat-value">{semesterCounts.length}</strong>
            <small className="stat-sub">Semesters currently enrolled</small>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon emerald">
            <AttendanceIcon size={20} />
          </div>
          <div className="stat-body">
            <span className="stat-label">Today&apos;s Attendance</span>
            <strong className="stat-value">
              {attendanceStats.rate !== null ? `${attendanceStats.rate}%` : "—"}
            </strong>
            <small className="stat-sub">
              {attendanceStats.totalMarked > 0
                ? `${attendanceStats.present} of ${attendanceStats.totalMarked} marked present`
                : "No roll marked yet today"}
            </small>
          </div>
        </article>
      </div>

      <div className="analytics-grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>Course Distribution</h3>
              <p>Click any course to filter the student directory</p>
            </div>
            <span className="badge-neutral">{courseCounts.length} courses</span>
          </div>

          {courseCounts.length === 0 ? (
            <div className="empty-box compact">
              <p>No course records available yet.</p>
            </div>
          ) : (
            <div className="distribution-list">
              {courseCounts.map((item) => {
                const pct = students.length
                  ? Math.round((item.count / students.length) * 100)
                  : 0;
                return (
                  <button
                    type="button"
                    className="bar-item clickable"
                    key={item.name}
                    onClick={() => onFilterCourse(item.name)}
                  >
                    <div className="bar-label">
                      <span className="bar-title">{item.name}</span>
                      <span className="bar-meta">
                        <strong>{item.count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>Semester Distribution</h3>
              <p>Click any semester to filter the student directory</p>
            </div>
            <span className="badge-neutral">
              {semesterCounts.length} semesters
            </span>
          </div>

          {semesterCounts.length === 0 ? (
            <div className="empty-box compact">
              <p>No semester records available yet.</p>
            </div>
          ) : (
            <div className="distribution-list">
              {semesterCounts.map((item) => {
                const pct = students.length
                  ? Math.round((item.count / students.length) * 100)
                  : 0;
                return (
                  <button
                    type="button"
                    className="bar-item clickable"
                    key={item.name}
                    onClick={() => onFilterSemester(item.name)}
                  >
                    <div className="bar-label">
                      <span className="bar-title">Semester {item.name}</span>
                      <span className="bar-meta">
                        <strong>{item.count}</strong> ({pct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill semester-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Recent Student Records</h3>
            <p>Latest enrolled students in Kargil DCPD</p>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => onNavigate("students")}
          >
            View all students →
          </button>
        </div>

        <StudentTable
          students={students.slice(0, 5)}
          onEdit={onEditStudent}
          onDelete={onDeleteStudent}
          compact
          emptyTitle="No students added yet"
          emptySubtitle="Click Add Student above to register your first student."
        />
      </div>
    </section>
  );
}
