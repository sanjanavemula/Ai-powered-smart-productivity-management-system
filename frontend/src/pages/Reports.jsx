import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

export default function Reports() {
  const { showToast } = useToast();
  const [range, setRange] = useState("weekly");
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get("/dashboard/productivity", { params: { range } })
      .then((res) => setData(res.data))
      .catch((err) => showToast(getErrorMessage(err, "Couldn't load the report."), "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 24 }}>Productivity analysis</h1>
        <div style={{ display: "flex", gap: 8 }}>
          {["daily", "weekly", "monthly"].map((r) => (
            <button key={r} className={`btn btn-sm ${range === r ? "btn-primary" : "btn-outline"}`} onClick={() => setRange(r)}>
              {r[0].toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
            <div className="card">
              <div style={{ fontSize: 13, color: "var(--slate)" }}>Completion rate</div>
              <div style={{ fontSize: 30, fontFamily: "var(--font-mono)" }}>{data.completionRate}%</div>
            </div>
            <div className="card">
              <div style={{ fontSize: 13, color: "var(--slate)" }}>Tasks completed</div>
              <div style={{ fontSize: 30, fontFamily: "var(--font-mono)" }}>{data.completedTasks} / {data.totalTasks}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: 13, color: "var(--slate)" }}>Most productive hour(s)</div>
              <div style={{ fontSize: 20, fontFamily: "var(--font-mono)" }}>
                {data.mostProductiveHours.length ? data.mostProductiveHours.map((h) => `${h}:00`).join(", ") : "—"}
              </div>
            </div>
          </div>

          <div className="card">
            <strong style={{ fontSize: 14 }}>Suggestions to improve</strong>
            <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 14, color: "var(--slate)", lineHeight: 1.7 }}>
              {data.suggestions.length === 0 && <li>Nothing to flag — keep it up!</li>}
              {data.suggestions.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
