import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate("/home");
    } catch (err) {
      setError(err?.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page" style={{ alignItems: "center", justifyContent: "center" }}>
      <div className="card" style={{ width: 400 }}>
        <div className="spectrum-bar" style={{ marginBottom: 16 }} />
        <h2 style={{ fontSize: 24, marginBottom: 4 }}>Welcome back</h2>
        <p className="helper-text" style={{ marginBottom: 20 }}>Log in to see today's ranked list.</p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}
          <button className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Logging in…" : "Log in"}
          </button>
        </form>

        <p style={{ marginTop: 18, fontSize: 13.5, textAlign: "center", color: "var(--slate)" }}>
          New here? <Link to="/register" style={{ color: "var(--amber)", fontWeight: 600 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
