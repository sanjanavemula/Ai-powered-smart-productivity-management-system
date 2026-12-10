import React, { useEffect, useState, useCallback } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";
import { toDatetimeLocalValue, formatDeadline, isOverdue } from "../utils/dates.js";

const empty = { title: "", description: "", category: "General", priority: "medium", deadline: "" };

export default function Tasks() {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: "", priority: "", search: "", sortBy: "createdAt", order: "desc" });
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null); // holds the task being edited, or null

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const res = await api.get("/tasks", { params });
      setTasks(res.data.tasks);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't load tasks."), "error");
    } finally {
      setLoading(false);
    }
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    function onDataChanged(e) {
      if (e.detail?.resources?.includes("tasks")) load();
    }
    window.addEventListener("taskflow:data-changed", onDataChanged);
    return () => window.removeEventListener("taskflow:data-changed", onDataChanged);
  }, [load]);

  async function createTask(e) {
    e.preventDefault();
    if (!form.title.trim()) return showToast("Give the task a title first.", "error");
    try {
      // "" from an empty date input must NOT be sent as an empty string — the backend
      // treats that as "clear the date", which is correct, but we still normalize here
      // so the request always carries a real value or omits the field.
      const payload = { ...form, deadline: form.deadline || null };
      await api.post("/tasks", payload);
      setForm(empty);
      setShowForm(false);
      showToast("Task created.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't create the task."), "error");
    }
  }

  async function updateTask(id, patch) {
    try {
      await api.patch(`/tasks/${id}`, patch);
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't update the task."), "error");
    }
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editingTask.title.trim()) return showToast("Title can't be empty.", "error");
    try {
      await api.patch(`/tasks/${editingTask._id}`, {
        title: editingTask.title,
        description: editingTask.description,
        category: editingTask.category,
        priority: editingTask.priority,
        deadline: editingTask.deadline || null,
      });
      setEditingTask(null);
      showToast("Task updated.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't save changes."), "error");
    }
  }

  async function deleteTask(id) {
    if (!confirm("Delete this task?")) return;
    try {
      await api.delete(`/tasks/${id}`);
      showToast("Task deleted.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't delete the task."), "error");
    }
  }

  async function runAiPrioritize() {
    try {
      await api.post("/ai/prioritize");
      showToast("Tasks re-ranked by the AI.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't re-run prioritization."), "error");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 24 }}>Tasks</h1>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-outline btn-sm" onClick={runAiPrioritize}>Re-run AI prioritization</button>
          <button className="btn btn-accent btn-sm" onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ New task"}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={createTask} className="card" style={{ marginBottom: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="field">
            <label>Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <div className="field">
            <label>Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Deadline (optional)</label>
            <input type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
          <button className="btn btn-primary" style={{ gridColumn: "1 / -1" }}>Create task</button>
        </form>
      )}

      <div className="card" style={{ marginBottom: 20, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="field" style={{ marginBottom: 0, flex: 1, minWidth: 180 }}>
          <label>Search</label>
          <input placeholder="Search tasks…" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Status</label>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Priority</label>
          <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Sort by</label>
          <select value={filters.sortBy} onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}>
            <option value="createdAt">Newest</option>
            <option value="deadline">Deadline</option>
            <option value="aiPriorityScore">AI priority score</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading && <p className="helper-text" style={{ padding: 20 }}>Loading tasks…</p>}
        {!loading && tasks.length === 0 && <p className="helper-text" style={{ padding: 20 }}>No tasks match your filters.</p>}
        {!loading && tasks.map((t) => {
          const overdue = isOverdue(t.deadline, t.status);
          const deadlineLabel = formatDeadline(t.deadline);
          return (
            <div key={t._id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", borderBottom: "1px solid var(--line)" }}>
              <input
                type="checkbox"
                checked={t.status === "completed"}
                onChange={() => updateTask(t._id, { status: t.status === "completed" ? "pending" : "completed" })}
              />
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setEditingTask({ ...t, deadline: toDatetimeLocalValue(t.deadline) })}>
                <div style={{ fontSize: 14.5, textDecoration: t.status === "completed" ? "line-through" : "none", color: t.status === "completed" ? "var(--slate-light)" : "var(--ink)" }}>
                  {t.title}
                </div>
                <div style={{ fontSize: 12, color: overdue ? "var(--danger)" : "var(--slate-light)", marginTop: 2, fontWeight: overdue ? 600 : 400 }}>
                  {t.category}
                  {deadlineLabel ? ` · due ${deadlineLabel}${overdue ? " (overdue)" : ""}` : " · no deadline"}
                  {` · AI score ${t.aiPriorityScore}`}
                </div>
              </div>
              <span className={`badge badge-${t.priority}`}>{t.priority}</span>
              <button className="btn btn-outline btn-sm" onClick={() => setEditingTask({ ...t, deadline: toDatetimeLocalValue(t.deadline) })}>Edit</button>
              <button className="btn btn-danger btn-sm" onClick={() => deleteTask(t._id)}>Delete</button>
            </div>
          );
        })}
      </div>

      {editingTask && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(27,33,48,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60 }}
          onClick={(e) => e.target === e.currentTarget && setEditingTask(null)}
        >
          <form onSubmit={saveEdit} className="card" style={{ width: 440, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <h3 style={{ gridColumn: "1 / -1", fontSize: 18, marginBottom: 4 }}>Edit task</h3>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Title</label>
              <input required value={editingTask.title} onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })} />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Description</label>
              <textarea rows={2} value={editingTask.description || ""} onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })} />
            </div>
            <div className="field">
              <label>Category</label>
              <input value={editingTask.category || ""} onChange={(e) => setEditingTask({ ...editingTask, category: e.target.value })} />
            </div>
            <div className="field">
              <label>Priority</label>
              <select value={editingTask.priority} onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Deadline</label>
              <input type="datetime-local" value={editingTask.deadline} onChange={(e) => setEditingTask({ ...editingTask, deadline: e.target.value })} />
              <span className="helper-text">Clear this field to remove the deadline.</span>
            </div>
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10 }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setEditingTask(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }}>Save changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
