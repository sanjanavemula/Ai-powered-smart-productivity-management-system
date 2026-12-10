import React from "react";
import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div className="page">
      <header style={{ padding: "28px 0" }}>
        <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              aria-hidden
              style={{
                width: 34, height: 34, borderRadius: 8, background: "var(--ink)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <div className="spectrum-bar" style={{ width: 18 }} />
            </div>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 600 }}>
              TaskFlow <span style={{ color: "var(--amber)" }}>AI</span>
            </span>
          </div>
          <nav style={{ display: "flex", gap: 12 }}>
            <Link to="/login" className="btn btn-outline btn-sm">Log in</Link>
            <Link to="/register" className="btn btn-accent btn-sm">Register</Link>
          </nav>
        </div>
      </header>

      <main style={{ flex: 1, display: "flex", alignItems: "center" }}>
        <div className="container">
          <div style={{ maxWidth: 700 }}>
            <div className="spectrum-bar" style={{ marginBottom: 22 }} />
            <h1 style={{ fontSize: 46, lineHeight: 1.12, fontWeight: 600, letterSpacing: "-0.01em" }}>
              Your to-do list already knows what's urgent.<br />You just haven't asked it yet.
            </h1>
            <p style={{ marginTop: 22, fontSize: 17, color: "var(--slate)", lineHeight: 1.6, maxWidth: 560 }}>
              <strong style={{ color: "var(--ink)" }}>The problem: </strong>
              most task apps make you decide what to do next, every single time — re-reading the same
              list, re-weighing the same deadlines, while due dates quietly slip.
            </p>
            <p style={{ marginTop: 14, fontSize: 17, color: "var(--slate)", lineHeight: 1.6, maxWidth: 560 }}>
              <strong style={{ color: "var(--ink)" }}>What TaskFlow AI does: </strong>
              it's a task manager that ranks your own work for you — combining priority, deadline
              pressure, and your habits into one ordered list — then wraps it in a calendar,
              a Pomodoro timer, goals, notes, and a productivity report, with an AI assistant
              on hand whenever you want a second opinion.
            </p>

            <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
              <Link to="/register" className="btn btn-primary">Create your account</Link>
              <Link to="/login" className="btn btn-outline">I already have one</Link>
            </div>
          </div>
        </div>
      </main>

      <footer style={{ padding: "20px 0", borderTop: "1px solid var(--line)" }}>
        <div className="container" style={{ fontSize: 13, color: "var(--slate-light)" }}>
          TaskFlow AI — plan less, do more.
        </div>
      </footer>
    </div>
  );
}
