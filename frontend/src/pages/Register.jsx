import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      navigate("/home");
    } catch (err) {
      setError(err?.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page" style={{ alignItems: "center", justifyContent: "center" }}>
      <div className="card" style={{ width: 400 }}>
        <div className="spectrum-bar" style={{ marginBottom: 16 }} />
        <h2 style={{ fontSize: 24, marginBottom: 4 }}>Create your account</h2>
        <p className="helper-text" style={{ marginBottom: 20 }}>Start letting TaskFlow AI rank your day for you.</p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <span className="helper-text">At least 8 characters.</span>
          </div>
          {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}
          <button className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Creating account…" : "Register"}
          </button>
        </form>

        <p style={{ marginTop: 18, fontSize: 13.5, textAlign: "center", color: "var(--slate)" }}>
          Already have an account? <Link to="/login" style={{ color: "var(--amber)", fontWeight: 600 }}>Log in</Link>
        </p>
      </div>
    </div>
  );
}
