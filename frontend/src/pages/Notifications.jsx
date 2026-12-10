import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

export default function Notifications() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);

  async function load() {
    try {
      const res = await api.get("/notifications");
      setItems(res.data.notifications);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't load notifications."), "error");
    }
  }
  useEffect(() => { load(); }, []);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't update that notification."), "error");
    }
  }
  async function markAllRead() {
    try {
      await api.patch("/notifications/read-all");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't mark notifications read."), "error");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 24 }}>Notifications</h1>
        <button className="btn btn-outline btn-sm" onClick={markAllRead}>Mark all as read</button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {items.length === 0 && <p className="helper-text" style={{ padding: 20 }}>You're all caught up.</p>}
        {items.map((n) => (
          <div
            key={n._id}
            style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "14px 20px", borderBottom: "1px solid var(--line)", background: n.read ? "transparent" : "#F6EAD2",
            }}
          >
            <div>
              <div style={{ fontSize: 14 }}>{n.message}</div>
              <div style={{ fontSize: 11.5, color: "var(--slate-light)", marginTop: 3 }}>
                {new Date(n.createdAt).toLocaleString()} · {n.type.replace(/_/g, " ")}
              </div>
            </div>
            {!n.read && <button className="btn btn-ghost btn-sm" onClick={() => markRead(n._id)}>Mark read</button>}
          </div>
        ))}
      </div>

      <p className="helper-text" style={{ marginTop: 14 }}>
        Push, email, and SMS delivery require a push provider (e.g. Firebase), an SMTP provider, and
        an SMS provider (e.g. Twilio) respectively — this in-app feed works out of the box, and is
        the hook point for wiring those up.
      </p>
    </div>
  );
}
