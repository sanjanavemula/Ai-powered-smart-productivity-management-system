import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

const empty = { title: "", content: "", pinned: false, private: false };

function PinModal({ title, subtitle, needsCurrent, onSubmit, onClose }) {
  const [pin, setPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(27,33,48,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="card"
        style={{ width: 320 }}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ pin, currentPin });
        }}
      >
        <h3 style={{ fontSize: 16, marginBottom: 4 }}>{title}</h3>
        {subtitle && <p className="helper-text" style={{ marginBottom: 12 }}>{subtitle}</p>}
        {needsCurrent && (
          <div className="field">
            <label>Current PIN</label>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
            />
          </div>
        )}
        <div className="field">
          <label>{needsCurrent ? "New PIN" : "PIN"} (4–8 digits)</label>
          <input
            type="password"
            inputMode="numeric"
            autoFocus={!needsCurrent}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" style={{ flex: 1 }}>Continue</button>
        </div>
      </form>
    </div>
  );
}

export default function Notes() {
  const { showToast } = useToast();
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [unlockedIds, setUnlockedIds] = useState(() => new Set());

  // Which modal is open: null | "setPin" | { type: "unlock", noteId }
  const [modal, setModal] = useState(null);

  async function load(q) {
    try {
      const res = await api.get("/notes", { params: q ? { search: q } : {} });
      setNotes(res.data.notes);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't load notes."), "error");
    }
  }
  async function loadPinStatus() {
    try {
      const res = await api.get("/notes/privacy/status");
      setHasPin(res.data.hasPin);
    } catch {
      // non-fatal — privacy features just stay unavailable
    }
  }
  useEffect(() => { load(search); }, [search]);
  useEffect(() => { loadPinStatus(); }, []);

  useEffect(() => {
    function onDataChanged(e) {
      if (e.detail?.resources?.includes("notes")) load(search);
    }
    window.addEventListener("taskflow:data-changed", onDataChanged);
    return () => window.removeEventListener("taskflow:data-changed", onDataChanged);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  async function createNote(e) {
    e.preventDefault();
    if (!form.title.trim()) return showToast("Give the note a title first.", "error");
    if (form.private && !hasPin) {
      showToast("Set a privacy PIN first — click \"Set up private notes\" below.", "error");
      return;
    }
    try {
      await api.post("/notes", form);
      setForm(empty);
      setShowForm(false);
      showToast("Note saved.", "success");
      load(search);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't save the note."), "error");
    }
  }

  async function togglePin(note) {
    try {
      await api.patch(`/notes/${note._id}`, { pinned: !note.pinned });
      load(search);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't update the note."), "error");
    }
  }

  async function remove(id) {
    if (!confirm("Delete this note?")) return;
    try {
      await api.delete(`/notes/${id}`);
      showToast("Note deleted.", "success");
      load(search);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't delete the note."), "error");
    }
  }

  function requestUnlock(noteId) {
    setModal({ type: "unlock", noteId });
  }

  async function handleUnlockSubmit({ pin }) {
    try {
      const res = await api.post("/notes/privacy/verify", { pin });
      if (res.data.valid) {
        setUnlockedIds((prev) => new Set(prev).add(modal.noteId));
        setModal(null);
      } else {
        showToast("Incorrect PIN.", "error");
      }
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't verify the PIN."), "error");
    }
  }

  function relock(noteId) {
    setUnlockedIds((prev) => {
      const next = new Set(prev);
      next.delete(noteId);
      return next;
    });
  }

  async function handleSetPinSubmit({ pin, currentPin }) {
    try {
      await api.post("/notes/privacy/pin", { pin, currentPin: hasPin ? currentPin : undefined });
      setHasPin(true);
      setModal(null);
      showToast(hasPin ? "PIN updated." : "Privacy PIN set — you can now mark notes private.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't save the PIN."), "error");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 24 }}>Notes</h1>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={() => setModal("setPin")}>
            {hasPin ? "Change privacy PIN" : "Set up private notes"}
          </button>
          <button className="btn btn-accent btn-sm" onClick={() => setShowForm((s) => !s)}>{showForm ? "Cancel" : "+ New note"}</button>
        </div>
      </div>

      <div className="field" style={{ marginBottom: 20 }}>
        <input placeholder="Search notes…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {showForm && (
        <form onSubmit={createNote} className="card" style={{ marginBottom: 20 }}>
          <div className="field">
            <label>Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label>Content</label>
            {/* Simple rich-text via contentEditable-free textarea to avoid extra deps;
                swap in a library like react-quill for full rich text formatting. */}
            <textarea rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5, marginBottom: 10 }}>
            <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
            Pin this note
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5, marginBottom: 12 }}>
            <input
              type="checkbox"
              checked={form.private}
              onChange={(e) => setForm({ ...form, private: e.target.checked })}
            />
            Make this note private (hidden behind your PIN)
          </label>
          {form.private && !hasPin && (
            <p className="helper-text" style={{ marginTop: -6, marginBottom: 12, color: "var(--danger)" }}>
              You haven't set a privacy PIN yet — click "Set up private notes" above first.
            </p>
          )}
          <button className="btn btn-primary">Save note</button>
        </form>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        {notes.map((n) => {
          const isLocked = n.private && !unlockedIds.has(n._id);
          return (
            <div key={n._id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <strong style={{ fontSize: 14.5 }}>
                  {n.private && "🔒 "}{n.title}
                </strong>
                <button className="btn btn-ghost btn-sm" onClick={() => togglePin(n)} title="Pin">
                  {n.pinned ? "★" : "☆"}
                </button>
              </div>

              {isLocked ? (
                <div style={{ marginTop: 10 }}>
                  <p className="helper-text">This note is private.</p>
                  <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => requestUnlock(n._id)}>
                    Unlock
                  </button>
                </div>
              ) : (
                <p style={{ fontSize: 13.5, color: "var(--slate)", marginTop: 8, whiteSpace: "pre-wrap" }}>{n.content}</p>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                {n.private && !isLocked && (
                  <button className="btn btn-outline btn-sm" onClick={() => relock(n._id)}>Re-lock</button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => remove(n._id)}>Delete</button>
              </div>
            </div>
          );
        })}
        {notes.length === 0 && <p className="helper-text">No notes found.</p>}
      </div>

      {modal === "setPin" && (
        <PinModal
          title={hasPin ? "Change your privacy PIN" : "Set up private notes"}
          subtitle="This PIN hides the content of notes you mark private until you unlock them — handy if someone else might glance at your screen."
          needsCurrent={hasPin}
          onSubmit={handleSetPinSubmit}
          onClose={() => setModal(null)}
        />
      )}

      {modal && modal.type === "unlock" && (
        <PinModal
          title="Enter your PIN"
          subtitle="Unlock this private note."
          needsCurrent={false}
          onSubmit={handleUnlockSubmit}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
