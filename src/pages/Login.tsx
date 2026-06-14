import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";

export default function Login() {
  const { dispatch } = useApp();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await api.post<{
        access_token: string;
        user: Record<string, unknown>;
      }>("/auth/login", { email, password }, false);
      dispatch({
        type: "LOGIN",
        token: res.access_token,
        user: res.user ?? {},
      });
      nav("/");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="screen center-page">
      <div className="logo-box">
        <div className="logo-circle">WC</div>
        <span className="lang-btn">العربية</span>
      </div>

      <h2 className="page-title">Welcome back!</h2>
      <p className="page-sub">
        Enter the following information to access your account!
      </p>

      <form onSubmit={handleSubmit} className="form-card">
        <label className="field-label">E-mail</label>
        <input
          className="field-input"
          type="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label className="field-label">Password</label>
        <div className="pw-wrap">
          <input
            className="field-input"
            type={showPw ? "text" : "password"}
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="pw-toggle"
            onClick={() => setShowPw((v) => !v)}
          >
            {showPw ? "🙈" : "👁"}
          </button>
        </div>

        <div className="forgot-row">
          <button type="button" className="link-btn">
            Forgot Password
          </button>
        </div>

        {err && <p className="error-msg">{err}</p>}

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? "Logging in…" : "Login"}
        </button>

        <p className="signup-row">
          Don't have an account?{" "}
          <button type="button" className="link-btn bold">
            Sign up
          </button>
        </p>
      </form>

      <button type="button" className="link-btn guest-btn">
        Continue as a guest
      </button>
    </div>
  );
}
