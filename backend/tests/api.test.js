import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { after, beforeEach, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { createApp, resolveFrontendDistDir } from "../src/app.js";
import { resolveSslConfig, setPool } from "../src/config/db.js";

function invokeApp(app, { method = "GET", url = "/", headers = {}, body = undefined } = {}) {
  return new Promise((resolve, reject) => {
    const reqSocket = new PassThrough();
    const resSocket = new PassThrough();
    resSocket.resume();

    const req = new http.IncomingMessage(reqSocket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    let payloadBuffer = null;
    if (body !== undefined) {
      const serialized = typeof body === "string" ? body : JSON.stringify(body);
      payloadBuffer = Buffer.from(serialized, "utf8");
      if (!req.headers["content-type"]) {
        req.headers["content-type"] = "application/json";
      }
      req.headers["content-length"] = String(payloadBuffer.length);
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.assignSocket(resSocket);
    res.write = (chunk, encoding, cb) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      return origWrite(chunk, encoding, cb);
    };
    res.end = (chunk, encoding, cb) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      return origEnd(chunk, encoding, cb);
    };

    res.on("finish", () => {
      const rawText = Buffer.concat(chunks).toString("utf8");
      let json = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        json = null;
      }
      reqSocket.destroy();
      resSocket.destroy();
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text: rawText,
        json,
      });
    });

    res.on("error", reject);

    app.handle(req, res, (err) => {
      if (err) reject(err);
    });

    if (payloadBuffer) {
      req.push(payloadBuffer);
    }
    req.push(null);
  });
}

function createMockDb() {
  const state = {
    admins: [],
    students: [],
    attendance: [],
    nextAdminId: 1,
    nextStudentId: 1,
    nextAttendanceId: 1,
    failHealth: false,
  };

  function makePgUniqueError(constraint, detail) {
    const err = new Error(`duplicate key value violates unique constraint "${constraint}"`);
    err.code = "23505";
    err.constraint = constraint;
    err.detail = detail;
    return err;
  }

  async function runQuery(sql, params = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();

    if (normalized === "SELECT 1") {
      if (state.failHealth) {
        throw new Error("Connection refused");
      }
      return { rows: [{ "?column?": 1 }], rowCount: 1 };
    }

    if (normalized.startsWith("SELECT id, username, password, created_at, updated_at FROM admins")) {
      const username = String(params[0]).toLowerCase();
      const found = state.admins.find((a) => a.username.toLowerCase() === username);
      return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
    }

    if (normalized.startsWith("INSERT INTO admins")) {
      const [username, password] = params;
      if (state.admins.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
        throw makePgUniqueError("admins_username_key", `Key (username)=(${username}) already exists.`);
      }
      const now = new Date().toISOString();
      const row = {
        id: state.nextAdminId++,
        username,
        password,
        created_at: now,
        updated_at: now,
      };
      state.admins.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (normalized.startsWith("SELECT id, name, roll_number, email, course, semester, created_at, updated_at FROM students WHERE name ILIKE")) {
      const term = String(params[0]).replace(/%/g, "").toLowerCase();
      const rows = state.students
        .filter((s) =>
          [s.name, s.roll_number, s.email, s.course, String(s.semester)].some((v) =>
            v.toLowerCase().includes(term)
          )
        )
        .slice()
        .reverse();
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith("SELECT id, name, roll_number, email, course, semester, created_at, updated_at FROM students ORDER BY")) {
      const rows = state.students.slice().reverse();
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith("SELECT id, name, roll_number, email, course, semester, created_at, updated_at FROM students WHERE id = $1")) {
      const found = state.students.find((s) => s.id === params[0]);
      return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
    }

    if (normalized.startsWith("INSERT INTO students")) {
      const [name, roll_number, email, course, semester] = params;
      if (state.students.some((s) => s.roll_number === roll_number)) {
        throw makePgUniqueError("students_roll_number_key", `Key (roll_number)=(${roll_number}) already exists.`);
      }
      if (state.students.some((s) => s.email === email)) {
        throw makePgUniqueError("students_email_key", `Key (email)=(${email}) already exists.`);
      }
      const now = new Date().toISOString();
      const row = {
        id: state.nextStudentId++,
        name,
        roll_number,
        email,
        course,
        semester,
        created_at: now,
        updated_at: now,
      };
      state.students.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (normalized.startsWith("UPDATE students SET")) {
      const [id, name, roll_number, email, course, semester] = params;
      const idx = state.students.findIndex((s) => s.id === id);
      if (idx === -1) return { rows: [], rowCount: 0 };
      if (state.students.some((s) => s.id !== id && s.roll_number === roll_number)) {
        throw makePgUniqueError("students_roll_number_key", "duplicate roll_number");
      }
      if (state.students.some((s) => s.id !== id && s.email === email)) {
        throw makePgUniqueError("students_email_key", "duplicate email");
      }
      const updated = {
        ...state.students[idx],
        name,
        roll_number,
        email,
        course,
        semester,
        updated_at: new Date().toISOString(),
      };
      state.students[idx] = updated;
      return { rows: [updated], rowCount: 1 };
    }

    if (normalized.startsWith("DELETE FROM students WHERE id = $1")) {
      const idx = state.students.findIndex((s) => s.id === params[0]);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const [removed] = state.students.splice(idx, 1);
      state.attendance = state.attendance.filter((a) => a.student_id !== removed.id);
      return { rows: [{ id: removed.id }], rowCount: 1 };
    }

    if (normalized.startsWith("SELECT id FROM students WHERE id = ANY")) {
      const idSet = new Set(params[0]);
      const rows = state.students.filter((s) => idSet.has(s.id)).map((s) => ({ id: s.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized === "BEGIN" || normalized === "COMMIT" || normalized === "ROLLBACK") {
      return { rows: [], rowCount: 0 };
    }

    if (normalized.startsWith("INSERT INTO attendance")) {
      const [studentIds, dates, statuses, markedBys] = params;
      const now = new Date().toISOString();
      for (let i = 0; i < studentIds.length; i += 1) {
        const existingIdx = state.attendance.findIndex(
          (a) => a.student_id === studentIds[i] && a.attendance_date === dates[i]
        );
        if (existingIdx >= 0) {
          state.attendance[existingIdx] = {
            ...state.attendance[existingIdx],
            status: statuses[i],
            marked_by: markedBys[i],
            updated_at: now,
          };
        } else {
          state.attendance.push({
            id: state.nextAttendanceId++,
            student_id: studentIds[i],
            attendance_date: dates[i],
            status: statuses[i],
            marked_by: markedBys[i],
            created_at: now,
            updated_at: now,
          });
        }
      }
      return { rows: [], rowCount: studentIds.length };
    }

    if (normalized.includes("FROM attendance a INNER JOIN students s")) {
      const targetDate = params[0];
      const rows = state.attendance
        .filter((a) => a.attendance_date === targetDate)
        .map((a) => {
          const s = state.students.find((st) => st.id === a.student_id);
          return {
            id: a.id,
            attendance_date: a.attendance_date,
            status: a.status,
            marked_by: a.marked_by,
            created_at: a.created_at,
            updated_at: a.updated_at,
            student_id: s.id,
            student_name: s.name,
            student_roll_number: s.roll_number,
            student_course: s.course,
            student_semester: s.semester,
          };
        });
      return { rows, rowCount: rows.length };
    }

    throw new Error(`Unhandled mock SQL: ${normalized}`);
  }

  return {
    state,
    pool: {
      query: runQuery,
      connect: async () => ({
        query: runQuery,
        release: () => {},
      }),
    },
  };
}

describe("resolveSslConfig", () => {
  it("disables SSL for localhost, Docker service names, and Render internal hosts", () => {
    assert.equal(resolveSslConfig("postgres://postgres:postgres@localhost:5432/sms", {}), false);
    assert.equal(resolveSslConfig("postgres://postgres:postgres@postgres:5432/sms", {}), false);
    assert.equal(resolveSslConfig("postgres://user:pass@dpg-12345-a/sms", {}), false);
    assert.equal(resolveSslConfig("postgres://user:pass@db.render.internal:5432/sms", {}), false);
  });

  it("enables SSL for external managed Postgres hosts and sslmode=require", () => {
    assert.deepEqual(
      resolveSslConfig("postgres://user:pass@ep-cool-123.us-east-2.aws.neon.tech/neondb", {}),
      { rejectUnauthorized: false }
    );
    assert.deepEqual(
      resolveSslConfig("postgres://user:pass@dpg-12345-a.oregon-postgres.render.com/sms", {}),
      { rejectUnauthorized: false }
    );
    assert.equal(
      resolveSslConfig("postgres://user:pass@ep-cool-123.neon.tech/neondb?sslmode=disable", {}),
      false
    );
    assert.deepEqual(
      resolveSslConfig("postgres://postgres:postgres@localhost:5432/sms", { DATABASE_SSL: "true" }),
      { rejectUnauthorized: false }
    );
  });
});

describe("Student Management API", () => {
  let mockDb;
  let app;
  let tempDist;

  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret-key";
    process.env.ADMIN_SETUP_KEY = "test-setup-key";

    mockDb = createMockDb();
    setPool(mockDb.pool);
    app = createApp({ frontendDistDir: "/nonexistent-dist" });
  });

  after(() => {
    if (tempDist && fs.existsSync(tempDist)) {
      fs.rmSync(tempDist, { recursive: true, force: true });
    }
    setPool(null);
  });

  it("reports database health via /api/health", async () => {
    const okRes = await invokeApp(app, { method: "GET", url: "/api/health" });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.json.status, "ok");

    mockDb.state.failHealth = true;
    const errRes = await invokeApp(app, { method: "GET", url: "/api/health" });
    assert.equal(errRes.status, 503);
    assert.equal(errRes.json.status, "error");
  });

  it("registers and authenticates an admin with setup key protection", async () => {
    const badKeyRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/register",
      body: {
        username: "admin1",
        password: "strongpassword123",
        setupKey: "wrong",
      },
    });
    assert.equal(badKeyRes.status, 403);

    const shortPwRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/register",
      body: {
        username: "admin1",
        password: "short",
        setupKey: "test-setup-key",
      },
    });
    assert.equal(shortPwRes.status, 400);

    const regRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/register",
      body: {
        username: "kargiladmin",
        password: "StrongPassword123!",
        setupKey: "test-setup-key",
      },
    });
    assert.equal(regRes.status, 201);

    const loginRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/login",
      body: {
        username: "kargiladmin",
        password: "StrongPassword123!",
      },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.json.token);
    assert.equal(loginRes.json.admin.username, "kargiladmin");
  });

  it("supports authenticated student CRUD, validation, duplicate detection, and attendance", async () => {
    const passwordHash = await bcrypt.hash("StrongPassword123!", 4);
    mockDb.state.admins.push({
      id: 1,
      username: "admin",
      password: passwordHash,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    const token = jwt.sign({ id: 1, username: "admin" }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    const unauthRes = await invokeApp(app, {
      method: "POST",
      url: "/api/students",
      body: {},
    });
    assert.equal(unauthRes.status, 401);

    const createRes = await invokeApp(app, {
      method: "POST",
      url: "/api/students",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        name: "Aarav Sharma",
        rollNumber: "KARGIL-001",
        email: "aarav@example.com",
        course: "Computer Science",
        semester: 2,
      },
    });
    assert.equal(createRes.status, 201);
    const { student } = createRes.json;
    assert.equal(student.rollNumber, "KARGIL-001");
    assert.equal(student.semester, 2);

    const dupRes = await invokeApp(app, {
      method: "POST",
      url: "/api/students",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        name: "Duplicate",
        rollNumber: "KARGIL-001",
        email: "other@example.com",
        course: "IT",
        semester: 1,
      },
    });
    assert.equal(dupRes.status, 409);

    const searchRes = await invokeApp(app, {
      method: "GET",
      url: "/api/students?search=Aarav",
    });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.json.length, 1);

    const badDateRes = await invokeApp(app, {
      method: "POST",
      url: "/api/attendance",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        date: "2026-02-31",
        records: [{ studentId: student.id, status: "Present" }],
      },
    });
    assert.equal(badDateRes.status, 400);

    const markRes = await invokeApp(app, {
      method: "POST",
      url: "/api/attendance",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        date: "2026-12-17",
        records: [{ studentId: student.id, status: "Present" }],
      },
    });
    assert.equal(markRes.status, 200);

    const getAttRes = await invokeApp(app, {
      method: "GET",
      url: "/api/attendance?date=2026-12-17",
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(getAttRes.status, 200);
    assert.equal(getAttRes.json.length, 1);
    assert.equal(getAttRes.json[0].status, "Present");
    assert.equal(getAttRes.json[0].student.rollNumber, "KARGIL-001");

    const updateRes = await invokeApp(app, {
      method: "PUT",
      url: `/api/students/${student.id}`,
      headers: { Authorization: `Bearer ${token}` },
      body: { semester: 3 },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.student.semester, 3);

    const deleteRes = await invokeApp(app, {
      method: "DELETE",
      url: `/api/students/${student.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(mockDb.state.attendance.length, 0);
  });

  it("serves built frontend static files and returns JSON 404 for unknown /api routes", async () => {
    tempDist = fs.mkdtempSync(path.join(os.tmpdir(), "sms-dist-"));
    fs.writeFileSync(
      path.join(tempDist, "index.html"),
      "<!doctype html><html><body>SMS Built UI</body></html>"
    );

    const distApp = createApp({ frontendDistDir: tempDist });

    const htmlRes = await invokeApp(distApp, { method: "GET", url: "/students" });
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.text, /SMS Built UI/);

    const api404Res = await invokeApp(distApp, { method: "GET", url: "/api/unknown" });
    assert.equal(api404Res.status, 404);
    assert.equal(api404Res.json.message, "API endpoint not found");

    const resolvedDist = resolveFrontendDistDir({});
    assert.equal(resolvedDist.endsWith(path.join("frontend", "dist")), true);
  });
});
