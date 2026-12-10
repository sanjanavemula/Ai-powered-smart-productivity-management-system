import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../api";

function ScoreRing({ score }) {
  const angle = Math.round((score / 100) * 360);
  return (
    <div
      style={{
        width: 84, height: 84, borderRadius: "50%",
        background: `conic-gradient(var(--amber) ${angle}deg, #E9DAC0 0deg)`,
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
      }}
    >
      <div style={{ width: 66, height: 66, borderRadius: "50%", background: "var(--paper-raised)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <strong style={{ fontSize: 20, fontFamily: "var(--font-mono)" }}>{score}</strong>
        <span style={{ fontSize: 9, color: "var(--slate-light)" }}>SCORE</span>
      </div>
    </div>
  );
}

function TaskRow({ t }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
      <span style={{ fontSize: 14 }}>{t.title}</span>
      <span className={`badge badge-${t.priority}`}>{t.priority}</span>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard/overview")
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, "Couldn't load your dashboard.")));
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 26 }}>Your day, ranked</h1>
        <p className="helper-text" style={{ marginTop: 6 }}>Everything below is ordered by what the AI thinks needs your attention first.</p>
      </div>

      {error && (
        <div className="card" style={{ borderLeft: "3px solid var(--danger)" }}>
          <p style={{ fontSize: 14, color: "var(--danger)" }}>{error}</p>
        </div>
      )}

      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          <div className="card" style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <ScoreRing score={data.productivityScore} />
            <div>
              <div style={{ fontSize: 13, color: "var(--slate)" }}>Productivity score</div>
              <div style={{ fontSize: 13, color: "var(--slate-light)" }}>{data.completedTasks} of {data.totalTasks} tasks done</div>
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: 13, color: "var(--slate)", marginBottom: 6 }}>Today's tasks</div>
            <div style={{ fontSize: 30, fontFamily: "var(--font-mono)" }}>{data.todaysTasks.length}</div>
          </div>
          <div className="card">
            <div style={{ fontSize: 13, color: "var(--slate)", marginBottom: 6 }}>Overdue</div>
            <div style={{ fontSize: 30, fontFamily: "var(--font-mono)", color: data.overdue.length ? "var(--danger)" : "var(--ink)" }}>
              {data.overdue.length}
            </div>
          </div>
        </div>
      )}

      {data?.aiSuggestions?.length > 0 && (
        <div className="card">
          <div className="spectrum-bar" style={{ marginBottom: 10 }} />
          <strong style={{ fontSize: 14 }}>AI suggestions</strong>
          <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 14, color: "var(--slate)", lineHeight: 1.7 }}>
            {data.aiSuggestions.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      )}

      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div className="card">
            <strong style={{ fontSize: 14 }}>Today</strong>
            {data.todaysTasks.length === 0 && <p className="helper-text" style={{ marginTop: 8 }}>Nothing due today.</p>}
            {data.todaysTasks.map((t) => <TaskRow key={t._id} t={t} />)}
          </div>
          <div className="card">
            <strong style={{ fontSize: 14 }}>Upcoming (7 days)</strong>
            {data.upcoming.length === 0 && <p className="helper-text" style={{ marginTop: 8 }}>Nothing coming up.</p>}
            {data.upcoming.map((t) => <TaskRow key={t._id} t={t} />)}
          </div>
        </div>
      )}

      <div className="card">
        <strong style={{ fontSize: 14 }}>Quick actions</strong>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
          <Link to="/home/tasks" className="btn btn-outline btn-sm">+ New task</Link>
          <Link to="/home/goals" className="btn btn-outline btn-sm">Set a goal</Link>
          <Link to="/home/pomodoro" className="btn btn-outline btn-sm">Start a focus session</Link>
          <Link to="/home/reports" className="btn btn-outline btn-sm">View reports</Link>
        </div>
      </div>
    </div>
  );
}
