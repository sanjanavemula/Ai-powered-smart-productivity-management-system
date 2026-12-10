import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

const empty = { title: "", period: "weekly", targetValue: 1, dueDate: "" };

export default function Goals() {
  const { showToast } = useToast();
  const [goals, setGoals] = useState([]);
  const [form, setForm] = useState(empty);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    try {
      const res = await api.get("/goals");
      setGoals(res.data.goals);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't load goals."), "error");
    }
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    function onDataChanged(e) {
      if (e.detail?.resources?.includes("goals")) load();
    }
    window.addEventListener("taskflow:data-changed", onDataChanged);
    return () => window.removeEventListener("taskflow:data-changed", onDataChanged);
  }, []);

  async function createGoal(e) {
    e.preventDefault();
    try {
      await api.post("/goals", form);
      setForm(empty);
      setShowForm(false);
      showToast("Goal created.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't create the goal."), "error");
    }
  }

  async function bump(goal, delta) {
    const currentValue = Math.max(0, goal.currentValue + delta);
    try {
      await api.patch(`/goals/${goal._id}`, { currentValue });
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't update the goal."), "error");
    }
  }

  async function remove(id) {
    if (!confirm("Delete this goal?")) return;
    try {
      await api.delete(`/goals/${id}`);
      showToast("Goal deleted.", "success");
      load();
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't delete the goal."), "error");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 24 }}>Goals</h1>
        <button className="btn btn-accent btn-sm" onClick={() => setShowForm((s) => !s)}>{showForm ? "Cancel" : "+ New goal"}</button>
      </div>

      {showForm && (
        <form onSubmit={createGoal} className="card" style={{ marginBottom: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="field">
            <label>Period</label>
            <select value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div className="field">
            <label>Target value</label>
            <input type="number" min={1} value={form.targetValue} onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })} />
          </div>
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>Due date (optional)</label>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </div>
          <button className="btn btn-primary" style={{ gridColumn: "1 / -1" }}>Create goal</button>
        </form>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
        {goals.map((g) => (
          <div key={g._id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong style={{ fontSize: 15 }}>{g.title}</strong>
              <span className="badge badge-neutral">{g.period}</span>
            </div>
            <div style={{ height: 6, background: "#E9DAC0", borderRadius: 4, marginTop: 12, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${g.progressPct}%`, background: "var(--spectrum)" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
              <span className="helper-text">{g.currentValue} / {g.targetValue} ({g.progressPct}%)</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-outline btn-sm" onClick={() => bump(g, -1)}>-</button>
                <button className="btn btn-outline btn-sm" onClick={() => bump(g, 1)}>+</button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(g._id)}>Delete</button>
              </div>
            </div>
            {g.completed && <div style={{ marginTop: 8, fontSize: 12, color: "var(--teal)", fontWeight: 700 }}>✓ Completed</div>}
            {!g.completed && g.prediction && (
              <div
                style={{
                  marginTop: 10, fontSize: 12, lineHeight: 1.5, padding: "8px 10px", borderRadius: 8,
                  background:
                    g.prediction.status === "at-risk" ? "#F1DAD2" :
                    g.prediction.status === "no-data" ? "#EFE7D9" : "#E7EBDA",
                  color:
                    g.prediction.status === "at-risk" ? "var(--danger)" :
                    g.prediction.status === "no-data" ? "var(--slate)" : "var(--teal)",
                }}
              >
                🔮 {g.prediction.message}
              </div>
            )}
          </div>
        ))}
        {goals.length === 0 && <p className="helper-text">No goals yet — set your first one above.</p>}
      </div>
    </div>
  );
}
