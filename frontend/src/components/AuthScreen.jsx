import React, { useState } from "react";
import { loginAdminRequest, registerAdminRequest } from "../api";
import {
  AttendanceIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  GraduationIcon,
  LayersIcon,
  ShieldIcon,
} from "./Icons";

export default function AuthScreen({ initialNotice = "", onLoginSuccess }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showSetupKey, setShowSetupKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(
    initialNotice ? { type: "info", text: initialNotice } : null
  );

  function switchMode(nextMode) {
    setMode(nextMode);
    setPassword("");
    setSetupKey("");
    setFeedback(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      if (mode === "register") {
        const cleanUser = username.trim();
        if (cleanUser.length < 3) {
          throw new Error("Username must be at least 3 characters.");
        }
        if (password.length < 12) {
          throw new Error("Password must be at least 12 characters long.");
        }

        await registerAdminRequest({
          username: cleanUser,
          password,
          setupKey,
        });

        setMode("login");
        setUsername(cleanUser);
        setPassword("");
        setSetupKey("");
        setFeedback({
          type: "success",
          text: `Admin "${cleanUser}" registered! Sign in below to continue.`,
        });
        return;
      }

      const data = await loginAdminRequest({
        username: username.trim(),
        password,
      });

      const receivedToken =
        data.token || data.accessToken || data.jwt || data.data?.token;
      if (!receivedToken) {
        throw new Error(
          "Login response did not contain a token. Check the backend login response."
        );
      }

      const loggedInAs =
        data.admin?.username ||
        data.username ||
        data.user?.username ||
        data.data?.username ||
        username.trim() ||
        "Admin";

      setPassword("");
      onLoginSuccess({ token: receivedToken, adminName: loggedInAs });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Authentication failed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-grid">
        <section className="auth-showcase">
          <div className="auth-brand-pill">
            <GraduationIcon size={18} />
            <span>Kargil DCPD Academic Portal</span>
          </div>

          <h1>Manage students, courses, and daily attendance in one place.</h1>
          <p className="auth-lead">
            A streamlined PostgreSQL-backed administration portal built for fast
            record keeping, cohort analytics, and effortless daily roll calls.
          </p>

          <ul className="auth-features">
            <li>
              <span className="feature-icon">
                <LayersIcon size={18} />
              </span>
              <div>
                <strong>Live Cohort Analytics</strong>
                <span>Track enrollments across every course and semester.</span>
              </div>
            </li>
            <li>
              <span className="feature-icon">
                <AttendanceIcon size={18} />
              </span>
              <div>
                <strong>Daily Attendance Roll</strong>
                <span>Mark, filter, and save date-stamped attendance records.</span>
              </div>
            </li>
            <li>
              <span className="feature-icon">
                <ShieldIcon size={18} />
              </span>
              <div>
                <strong>Protected Admin Access</strong>
                <span>JWT authentication and setup-key gated admin onboarding.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="auth-card-wrap">
          <form className="auth-card" onSubmit={handleSubmit}>
            <div className="auth-card-header">
              <div className="brand-mark">SMS</div>
              <div>
                <h2>{mode === "login" ? "Admin Sign In" : "Register Admin"}</h2>
                <p>
                  {mode === "login"
                    ? "Enter your administrator credentials"
                    : "Create an admin account using your setup key"}
                </p>
              </div>
            </div>

            <div className="segmented-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={`segmented-tab ${mode === "login" ? "active" : ""}`}
                onClick={() => switchMode("login")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className={`segmented-tab ${mode === "register" ? "active" : ""}`}
                onClick={() => switchMode("register")}
              >
                Register Admin
              </button>
            </div>

            {feedback && (
              <div className={`alert ${feedback.type}`} role="status">
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="field-group">
              <label htmlFor="auth-username">Username</label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                placeholder="e.g. admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="auth-password">Password</label>
                {mode === "register" && (
                  <span
                    className={`hint-badge ${
                      password.length >= 12 ? "ok" : ""
                    }`}
                  >
                    {password.length >= 12 && <CheckIcon size={12} />}
                    {password.length}/12+ chars
                  </span>
                )}
              </div>
              <div className="input-with-action">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  placeholder={
                    mode === "register"
                      ? "Minimum 12 characters"
                      : "Enter your password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-icon-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <div className="field-group">
                <label htmlFor="auth-setup-key">Admin Setup Key</label>
                <div className="input-with-action">
                  <input
                    id="auth-setup-key"
                    type={showSetupKey ? "text" : "password"}
                    placeholder="Enter server ADMIN_SETUP_KEY"
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="input-icon-btn"
                    onClick={() => setShowSetupKey((prev) => !prev)}
                    aria-label={
                      showSetupKey ? "Hide setup key" : "Show setup key"
                    }
                  >
                    {showSetupKey ? (
                      <EyeOffIcon size={16} />
                    ) : (
                      <EyeIcon size={16} />
                    )}
                  </button>
                </div>
                <small className="field-hint">
                  First-time setup? Copy <code>ADMIN_SETUP_KEY</code> from your
                  server or Render dashboard environment variables.
                </small>
              </div>
            )}

            <button
              className="btn btn-primary full-width"
              type="submit"
              disabled={submitting}
            >
              {submitting
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating admin..."
                : mode === "login"
                  ? "Login to Dashboard"
                  : "Create Admin Account"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
