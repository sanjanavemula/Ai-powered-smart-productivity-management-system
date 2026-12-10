import React from "react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/home", label: "Dashboard", end: true },
  { to: "/home/tasks", label: "Tasks" },
  { to: "/home/calendar", label: "Calendar" },
  { to: "/home/goals", label: "Goals" },
  { to: "/home/notes", label: "Notes" },
  { to: "/home/pomodoro", label: "Pomodoro" },
  { to: "/home/reports", label: "Productivity" },
  { to: "/home/notifications", label: "Notifications" },
  { to: "/home/profile", label: "Profile & security" },
];

export default function Sidebar() {
  return (
    <aside style={{ width: 220, borderRight: "1px solid var(--line)", padding: "20px 12px", flexShrink: 0, background: "var(--paper-raised)" }}>
      <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            style={({ isActive }) => ({
              padding: "10px 14px", borderRadius: 8, fontSize: 14, fontWeight: 500,
              color: isActive ? "var(--ink)" : "var(--slate)",
              background: isActive ? "#F3E6C9" : "transparent",
              borderLeft: isActive ? "3px solid var(--amber)" : "3px solid transparent",
              textDecoration: "none",
            })}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
