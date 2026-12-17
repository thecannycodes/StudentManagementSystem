const STUDENTS_API = "/api/students";
const AUTH_API = "/api/auth";
const ATTENDANCE_API = "/api/attendance";

export class UnauthorizedError extends Error {
  constructor(message = "Your session has expired. Please sign in again.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function readResponse(response, { handleUnauthorized = true, onUnauthorized } = {}) {
  const text = await response.text();
  let data = {};

  if (text.trim()) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `Invalid server response (HTTP ${response.status}). Please check backend logs.`
      );
    }
  }

  if (response.status === 401 && handleUnauthorized) {
    if (onUnauthorized) {
      onUnauthorized(data.message || "Session expired. Please sign in again.");
    }
    throw new UnauthorizedError(data.message || "Session expired. Please sign in again.");
  }

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed (HTTP ${response.status})`
    );
  }

  return data;
}

function buildHeaders(token) {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function loginAdminRequest({ username, password }) {
  const response = await fetch(`${AUTH_API}/login`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ username, password }),
  });
  return readResponse(response, { handleUnauthorized: false });
}

export async function registerAdminRequest({ username, password, setupKey }) {
  const response = await fetch(`${AUTH_API}/register`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify({ username, password, setupKey }),
  });
  return readResponse(response, { handleUnauthorized: false });
}

export async function fetchStudentsRequest(token, onUnauthorized) {
  const response = await fetch(STUDENTS_API, {
    headers: buildHeaders(token),
  });
  const data = await readResponse(response, { onUnauthorized });
  const records = Array.isArray(data) ? data : data.students || data.data || [];
  if (!Array.isArray(records)) {
    throw new Error("Unexpected student records format.");
  }
  return records;
}

export async function saveStudentRequest(token, studentId, payload, onUnauthorized) {
  const isEditing = Boolean(studentId);
  const response = await fetch(
    isEditing ? `${STUDENTS_API}/${studentId}` : STUDENTS_API,
    {
      method: isEditing ? "PUT" : "POST",
      headers: buildHeaders(token),
      body: JSON.stringify({
        ...payload,
        semester: Number(payload.semester),
      }),
    }
  );
  return readResponse(response, { onUnauthorized });
}

export async function deleteStudentRequest(token, studentId, onUnauthorized) {
  const response = await fetch(`${STUDENTS_API}/${studentId}`, {
    method: "DELETE",
    headers: buildHeaders(token),
  });
  return readResponse(response, { onUnauthorized });
}

export async function fetchAttendanceByDateRequest(token, date, onUnauthorized) {
  const params = new URLSearchParams({ date });
  const response = await fetch(`${ATTENDANCE_API}?${params.toString()}`, {
    headers: buildHeaders(token),
  });
  const data = await readResponse(response, { onUnauthorized });
  return Array.isArray(data) ? data : [];
}

export async function saveAttendanceRequest(token, { date, records }, onUnauthorized) {
  const response = await fetch(ATTENDANCE_API, {
    method: "POST",
    headers: buildHeaders(token),
    body: JSON.stringify({ date, records }),
  });
  return readResponse(response, { onUnauthorized });
}
