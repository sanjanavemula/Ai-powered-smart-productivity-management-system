import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const AVATAR_COLORS = ["#B5793A", "#6F7D46", "#8A5F2F", "#9C4A34", "#6B5744", "#2E2013"];

export default function Profile() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [sessions, setSessions] = useState([]);
  const [history, setHistory] = useState([]);

  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", email: "", avatarColor: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) setProfileForm({ name: user.name, email: user.email, avatarColor: user.avatarColor });
  }, [user]);

  async function load() {
    try {
      const [s, h] = await Promise.all([api.get("/auth/sessions"), api.get("/auth/login-history")]);
      setSessions(s.data.sessions);
      setHistory(h.data.history);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't load your security info."), "error");
    }
  }
  useEffect(() => { load(); }, []);

  async function revoke(id) {
    if (!confirm("Log out this device?")) return;
    try {
      await api.delete(`/auth/sessions/${id}`);
      showToast("Device signed out.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't sign out that device."), "error");
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch("/auth/me", profileForm);
      setUser(res.data.user);
      setEditing(false);
      showToast("Profile updated.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't update your profile."), "error");
    } finally {
      setSavingProfile(false);
    }
  }

  function cancelEditProfile() {
    setProfileForm({ name: user.name, email: user.email, avatarColor: user.avatarColor });
    setEditing(false);
  }

  async function changePassword(e) {
    e.preventDefault();
    if (passwordForm.newPassword.length < 8) {
      return showToast("New password must be at least 8 characters.", "error");
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return showToast("New password and confirmation don't match.", "error");
    }
    setSavingPassword(true);
    try {
      const res = await api.post("/auth/change-password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      showToast(res.data.message || "Password changed.", "success");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPasswordForm(false);
      load(); // other devices were signed out — refresh the session list
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't change your password."), "error");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>Profile & security</h1>

      <div className="card" style={{ marginBottom: 20 }}>
        {!editing ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 56, height: 56, borderRadius: "50%", background: user?.avatarColor, color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700,
                }}
              >
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <strong style={{ fontSize: 17 }}>{user?.name}</strong>
                <div style={{ fontSize: 13.5, color: "var(--slate)" }}>{user?.email}</div>
                <span className="badge badge-neutral" style={{ marginTop: 6, display: "inline-block" }}>{user?.role}</span>
              </div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>Edit</button>
          </div>
        ) : (
          <form onSubmit={saveProfile}>
            <strong style={{ fontSize: 15, display: "block", marginBottom: 14 }}>Edit personal information</strong>
            <div className="field">
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                required
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Avatar color</label>
              <div style={{ display: "flex", gap: 8 }}>
                {AVATAR_COLORS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setProfileForm({ ...profileForm, avatarColor: c })}
                    style={{
                      width: 30, height: 30, borderRadius: "50%", background: c, border: profileForm.avatarColor === c ? "3px solid var(--ink)" : "1px solid var(--line)",
                    }}
                    aria-label={`Use ${c} as avatar color`}
                  />
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={cancelEditProfile}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={savingProfile}>
                {savingProfile ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        {!showPasswordForm ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <strong style={{ fontSize: 15 }}>Password</strong>
              <p className="helper-text">Change your password. This signs you out of every other device.</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setShowPasswordForm(true)}>Change password</button>
          </div>
        ) : (
          <form onSubmit={changePassword}>
            <strong style={{ fontSize: 15, display: "block", marginBottom: 14 }}>Change password</strong>
            <div className="field">
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                required
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
              />
              <span className="helper-text">At least 8 characters.</span>
            </div>
            <div className="field">
              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                required
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
              />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => {
                  setShowPasswordForm(false);
                  setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                }}
              >
                Cancel
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={savingPassword}>
                {savingPassword ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <strong style={{ fontSize: 15 }}>Active devices (sessions)</strong>
        <p className="helper-text" style={{ marginBottom: 12 }}>JWT-backed sessions — revoking one immediately signs that device out.</p>
        {sessions.map((s) => (
          <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
            <div>
              <div style={{ fontSize: 14 }}>{s.device} {s.current && <span className="badge badge-low">this device</span>}</div>
              <div className="helper-text">IP {s.ip} · signed in {new Date(s.createdAt).toLocaleString()}</div>
            </div>
            {!s.current && <button className="btn btn-danger btn-sm" onClick={() => revoke(s.id)}>Log out</button>}
          </div>
        ))}
      </div>

      <div className="card">
        <strong style={{ fontSize: 15 }}>Recent login history</strong>
        {history.map((h, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 13.5 }}>
            <span>{h.device} · {h.ip}</span>
            <span style={{ color: h.success ? "var(--teal)" : "var(--danger)" }}>
              {h.success ? "Success" : "Failed attempt"} · {new Date(h.at).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
