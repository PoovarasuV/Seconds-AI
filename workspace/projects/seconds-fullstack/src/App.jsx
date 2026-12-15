import { useEffect, useState } from "react";
export default function App() {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState("");
  const [apiUp, setApiUp] = useState(null);
  const [error, setError] = useState("");
  const load = async () => {
    try {
      const r = await fetch("/api/notes");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setNotes(await r.json());
      setApiUp(true); setError("");
    } catch (e) { setApiUp(false); setError("API unreachable — start the backend with `npm run server`."); }
  };
  useEffect(() => { void load(); }, []);
  const add = async () => {
    if (!title.trim()) return;
    const r = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); setError(d.error || "Failed to create note."); return; }
    setTitle(""); await load();
  };
  const toggle = async n => { await fetch(`/api/notes/${n.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: !n.done }) }); await load(); };
  const del = async n => { await fetch(`/api/notes/${n.id}`, { method: "DELETE" }); await load(); };
  return <main className="wrap">
    <h1>Notes API</h1>
    <p className="sub">Full-stack demo: React frontend + Express API + JSON-file database.</p>
    <span className={`api-status ${apiUp ? "up" : "down"}`}>{apiUp ? "API CONNECTED" : "API OFFLINE"}</span>
    {error && <div className="err">{error}</div>}
    <div className="card">
      <div className="row">
        <input className="input" placeholder="New note…" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
        <button className="btn" onClick={add}>Add</button>
        <button className="btn" style={{ background: "#eee", color: "#111" }} onClick={load}>Refresh</button>
      </div>
    </div>
    <div className="card">
      {notes.length === 0 && <p className="empty">No notes yet.</p>}
      {notes.map(n => <div className={`note ${n.done ? "done" : ""}`} key={n.id}>
        <input type="checkbox" checked={n.done} onChange={() => toggle(n)} />
        <span className="t">{n.title}</span>
        <button className="icon-btn" title="Delete" onClick={() => del(n)}>✕</button>
      </div>)}
    </div>
  </main>;
}
