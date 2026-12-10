import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header
      style={{
        height: 64, borderBottom: "1px solid var(--line)", background: "var(--paper-raised)",
        display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px",
        position: "sticky", top: 0, zIndex: 20,
      }}
    >
      <Link to="/home" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
        <div style={{ width: 28, height: 28, borderRadius: 7, background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="spectrum-bar" style={{ width: 14 }} />
        </div>
        <span style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 600, color: "var(--ink)" }}>
          TaskFlow <span style={{ color: "var(--amber)" }}>AI</span>
        </span>
      </Link>

      <div style={{ position: "relative" }}>
        <button
          onClick={() => setOpen((o) => !o)}
          style={{
            display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "1px solid var(--line)",
            borderRadius: 100, padding: "6px 14px 6px 6px",
          }}
        >
          <div
            style={{
              width: 30, height: 30, borderRadius: "50%", background: user?.avatarColor || "var(--amber)",
              color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13,
            }}
          >
            {user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{user?.name}</span>
        </button>

        {open && (
          <div
            className="card"
            style={{ position: "absolute", right: 0, top: 46, width: 220, padding: 8, zIndex: 30 }}
            onMouseLeave={() => setOpen(false)}
          >
            <Link to="/home/profile" onClick={() => setOpen(false)} style={{ display: "block", padding: "10px 12px", borderRadius: 8, fontSize: 14 }}>
              Profile & security
            </Link>
            <Link to="/home/notifications" onClick={() => setOpen(false)} style={{ display: "block", padding: "10px 12px", borderRadius: 8, fontSize: 14 }}>
              Notifications
            </Link>
            <button
              onClick={logout}
              className="btn btn-ghost"
              style={{ width: "100%", justifyContent: "flex-start", padding: "10px 12px", color: "var(--danger)" }}
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
