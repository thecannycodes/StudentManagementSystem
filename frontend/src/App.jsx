import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteStudentRequest,
  fetchAttendanceByDateRequest,
  fetchStudentsRequest,
  getTodayLocalDate,
  saveStudentRequest,
} from "./api";
import AttendanceView from "./components/AttendanceView";
import AuthScreen from "./components/AuthScreen";
import DashboardView from "./components/DashboardView";
import {
  AttendanceIcon,
  CloseIcon,
  DashboardIcon,
  LogoutIcon,
  MenuIcon,
  StudentsIcon,
} from "./components/Icons";
import { DeleteConfirmModal, StudentFormModal } from "./components/Modals";
import StudentsView from "./components/StudentsView";
import "./style.css";

const EMPTY_FORM = {
  name: "",
  rollNumber: "",
  email: "",
  course: "",
  semester: "",
};

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", Icon: DashboardIcon },
  { id: "students", label: "Students", Icon: StudentsIcon },
  { id: "attendance", label: "Attendance", Icon: AttendanceIcon },
];

function formatDisplayDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [admin, setAdmin] = useState(
    () => localStorage.getItem("admin") || "Admin"
  );
  const [authNotice, setAuthNotice] = useState("");
  const [activePage, setActivePage] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [savingStudent, setSavingStudent] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(false);

  const handleUnauthorized = useCallback((noticeMessage) => {
    localStorage.removeItem("token");
    localStorage.removeItem("admin");
    setToken("");
    setAdmin("Admin");
    setStudents([]);
    setTodayAttendance([]);
    setActivePage("dashboard");
    setShowForm(false);
    setDeleteTarget(null);
    setBanner(null);
    setAuthNotice(
      noticeMessage || "Your session has expired. Please sign in again."
    );
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const today = getTodayLocalDate();
      const [studentList, attendanceList] = await Promise.all([
        fetchStudentsRequest(token, handleUnauthorized),
        fetchAttendanceByDateRequest(token, today, handleUnauthorized).catch(
          (err) => {
            if (err.name === "UnauthorizedError") throw err;
            return [];
          }
        ),
      ]);
      setStudents(studentList);
      setTodayAttendance(attendanceList);
    } catch (error) {
      if (error.name !== "UnauthorizedError") {
        setBanner({
          type: "error",
          text: `Unable to load student records: ${error.message}`,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    if (token) {
      loadWorkspaceData();
    }
  }, [token, loadWorkspaceData]);

  const existingCourses = useMemo(
    () =>
      [...new Set(students.map((s) => s.course).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [students]
  );

  function handleLoginSuccess({ token: nextToken, adminName }) {
    localStorage.setItem("token", nextToken);
    localStorage.setItem("admin", adminName);
    setToken(nextToken);
    setAdmin(adminName);
    setAuthNotice("");
    setBanner(null);
    setActivePage("dashboard");
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("admin");
    setToken("");
    setAdmin("Admin");
    setStudents([]);
    setTodayAttendance([]);
    setActivePage("dashboard");
    setSearch("");
    setCourseFilter("");
    setSemesterFilter("");
    setBanner(null);
    setAuthNotice("");
    setMobileMenuOpen(false);
  }

  function navigateTo(page) {
    setActivePage(page);
    setMobileMenuOpen(false);
    setBanner(null);
  }

  function openAddForm() {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setShowForm(true);
    setBanner(null);
  }

  function openEditForm(student) {
    setEditingId(student.id || student._id);
    setFormData({
      name: student.name || "",
      rollNumber: student.rollNumber || "",
      email: student.email || "",
      course: student.course || "",
      semester: student.semester ?? "",
    });
    setShowForm(true);
    setBanner(null);
  }

  async function handleSaveStudent(event) {
    event.preventDefault();
    setBanner(null);
    setSavingStudent(true);

    try {
      await saveStudentRequest(token, editingId, formData, handleUnauthorized);
      setShowForm(false);
      const wasEditing = Boolean(editingId);
      setEditingId(null);
      await loadWorkspaceData();
      setBanner({
        type: "success",
        text: wasEditing
          ? "Student updated successfully."
          : "Student added successfully.",
      });
    } catch (error) {
      if (error.name !== "UnauthorizedError") {
        setBanner({
          type: "error",
          text: `Unable to save student: ${error.message}`,
        });
      }
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleConfirmDelete() {
    const id = deleteTarget?.id || deleteTarget?._id;
    if (!id) return;

    setDeletingStudent(true);
    try {
      await deleteStudentRequest(token, id, handleUnauthorized);
      setDeleteTarget(null);
      await loadWorkspaceData();
      setBanner({
        type: "success",
        text: "Student deleted successfully.",
      });
    } catch (error) {
      if (error.name !== "UnauthorizedError") {
        setBanner({
          type: "error",
          text: `Unable to delete student: ${error.message}`,
        });
      }
    } finally {
      setDeletingStudent(false);
    }
  }

  function handleJumpToCourse(courseName) {
    setCourseFilter(courseName);
    setSemesterFilter("");
    setSearch("");
    navigateTo("students");
  }

  function handleJumpToSemester(semesterVal) {
    setSemesterFilter(String(semesterVal));
    setCourseFilter("");
    setSearch("");
    navigateTo("students");
  }

  if (!token) {
    return (
      <AuthScreen
        initialNotice={authNotice}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage);

  return (
    <div className="app-layout">
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-mark">SMS</div>
            <div>
              <h2>Student Portal</h2>
              <span>Kargil DCPD</span>
            </div>
          </div>

          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="nav-heading">WORKSPACE</div>

        <nav className="nav-list" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-button ${activePage === id ? "active" : ""}`}
              onClick={() => navigateTo(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-profile">
            <div className="avatar">{admin.charAt(0).toUpperCase()}</div>
            <div className="admin-info">
              <strong>{admin}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            <LogoutIcon size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon size={20} />
            </button>

            <div>
              <span className="topbar-label">KARGIL DCPD • ACADEMIC ADMIN</span>
              <h2>{currentNav?.label || "Dashboard"}</h2>
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-date">{formatDisplayDate()}</span>
            <span className="topbar-user">
              <span className="status-dot" />
              {admin}
            </span>
          </div>
        </header>

        <div className="page-content">
          {banner && (
            <div className={`alert ${banner.type || "info"}`} role="status">
              <span>{banner.text}</span>
              <button
                type="button"
                className="alert-close"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          )}

          {activePage === "dashboard" && (
            <DashboardView
              admin={admin}
              students={students}
              todayAttendance={todayAttendance}
              loading={loading}
              onRefresh={loadWorkspaceData}
              onOpenAdd={openAddForm}
              onNavigate={navigateTo}
              onFilterCourse={handleJumpToCourse}
              onFilterSemester={handleJumpToSemester}
              onEditStudent={openEditForm}
              onDeleteStudent={setDeleteTarget}
            />
          )}

          {activePage === "students" && (
            <StudentsView
              students={students}
              loading={loading}
              search={search}
              onSearchChange={setSearch}
              courseFilter={courseFilter}
              onCourseFilterChange={setCourseFilter}
              semesterFilter={semesterFilter}
              onSemesterFilterChange={setSemesterFilter}
              onResetFilters={() => {
                setSearch("");
                setCourseFilter("");
                setSemesterFilter("");
              }}
              onOpenAdd={openAddForm}
              onEditStudent={openEditForm}
              onDeleteStudent={setDeleteTarget}
            />
          )}

          {activePage === "attendance" && (
            <AttendanceView
              token={token}
              students={students}
              onUnauthorized={handleUnauthorized}
              onNotify={setBanner}
              onAttendanceUpdated={setTodayAttendance}
            />
          )}
        </div>

        <footer className="footer">
          <span>Student Management System</span>
          <span>•</span>
          <span>Kargil DCPD</span>
        </footer>
      </main>

      <StudentFormModal
        open={showForm}
        editingId={editingId}
        formData={formData}
        existingCourses={existingCourses}
        submitting={savingStudent}
        onChange={setFormData}
        onClose={() => {
          setShowForm(false);
          setEditingId(null);
        }}
        onSubmit={handleSaveStudent}
      />

      <DeleteConfirmModal
        student={deleteTarget}
        deleting={deletingStudent}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
