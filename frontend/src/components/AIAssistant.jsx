import React, { useState, useRef, useEffect } from "react";
import api, { getErrorMessage } from "../api";

export default function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi, I'm Tasky. I can create/complete/delete tasks, goals, and notes for you directly — just tell me, e.g. \"create a task to buy milk due tomorrow\" — or ask how something works." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await api.post("/ai/assistant", { message: text }, { timeout: 20000 });
      setMessages((m) => [...m, { role: "assistant", text: res.data.reply, actionMode: res.data.mode === "action" }]);
      if (res.data.mode === "action" && res.data.refresh?.length) {
        window.dispatchEvent(new CustomEvent("taskflow:data-changed", { detail: { resources: res.data.refresh } }));
      }
    } catch (err) {
      const detail =
        err.code === "ECONNABORTED"
          ? "That took too long to answer — please try again."
          : getErrorMessage(err, "Sorry, I couldn't reach Tasky just now.");
      setMessages((m) => [...m, { role: "assistant", text: detail }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open Tasky, your AI assistant"
        style={{
          position: "fixed", bottom: 24, right: 24, width: 56, height: 56, borderRadius: "50%",
          background: "var(--ink)", color: "#fff", border: "none", boxShadow: "var(--shadow)",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, zIndex: 50,
        }}
      >
        {open ? "×" : "✦"}
      </button>

      {open && (
        <div
          className="card"
          style={{
            position: "fixed", bottom: 92, right: 24, width: 340, height: 440, zIndex: 50,
            display: "flex", flexDirection: "column", padding: 0, overflow: "hidden",
          }}
        >
          <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 8 }}>
            <div className="spectrum-bar" style={{ width: 14 }} />
            <strong style={{ fontSize: 14 }}>Tasky</strong>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                  background: m.role === "user" ? "var(--ink)" : m.actionMode ? "#E7EBDA" : "#F1E6D2",
                  color: m.role === "user" ? "#fff" : m.actionMode ? "var(--teal)" : "var(--ink)",
                  padding: "8px 12px", borderRadius: 12, fontSize: 13.5, maxWidth: "85%", lineHeight: 1.4,
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.text}
              </div>
            ))}
            {loading && <div style={{ fontSize: 13, color: "var(--slate-light)" }}>Thinking…</div>}
            <div ref={bottomRef} />
          </div>

          <div style={{ display: "flex", borderTop: "1px solid var(--line)", padding: 8, gap: 8 }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ask Tasky about your tasks…"
              style={{ flex: 1, border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", fontSize: 13.5 }}
            />
            <button className="btn btn-accent btn-sm" onClick={send} disabled={loading}>Send</button>
          </div>
        </div>
      )}
    </>
  );
}
