import { useMemo, useState } from "react";
const seed = [
  { id: 1, title: "Design landing page", status: "done", priority: "high" },
  { id: 2, title: "Write API documentation", status: "doing", priority: "medium" },
  { id: 3, title: "Fix login redirect bug", status: "todo", priority: "high" },
  { id: 4, title: "Add dark mode toggle", status: "todo", priority: "low" }
];
export default fuEOF
cat > src/App.jsx <<'EOF'
import { useMemo, useState } from "react";
const seed = [
  { id: 1, title: "Design landing page", status: "done", priority: "high" },
  { id: 2, title: "Write API documentation", status: "doing", priority: "medium" },
  { id: 3, title: "Fix login redirect bug", status: "todo", priority: "high" },
  { id: 4, title: "Add dark mode toggle", status: "todo", priority: "low" }
];
export default fuEOF
cat > src/App.jsx <<'EOF'
import { useMemo, useState } from "react";
const seed = [
  { id: 1, title: "Design landing page", status: "done", priority: "high" },
  { id:"t  o" } : x));
  const del = id => setTasks(t => t.filter(x => x.id !== id));
  const saveEdit = () => { if (!editTitle.trim()) return; setTasks(t => t.map(x => x.id === editing ? { ...x, title: editTitle.trim() } : x)); setEditing(null); };
  const visible = useMemo(() => tasks.filter(t => filter === "all" || t.status === filter), [tasks, filter]);
  const counts = { todo: tasks.filter(t => t.status === "todo").length, doing: tasks.filter(t => t.status === "doing").length, done: tasks.filter(t => t.status === "done").length };
  return <main>
    <h1>TaskFlow Lite</h1>
    <p className="sub">A responsive task manager with status workflow, priorities and filters.</p>
    <div className="stats">
      <div className="stat"><b>{counts.todo}</b><span>To do</span></div>
      <div className="stat"><b>{counts.doing}</b><span>In progress</span></div>
      <div className="stat"><b>{counts.done}</b><span>Done</span></div>
    </div>
    <div className="card">
      <div className="row">
        <input className="input" placeholder="Add a new task…" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} />
        <select className="input" style={{ flex: "0 0 120px" }} value={priority} onChange={e => setPriority(e.target.value)}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
        </select>
        <button className="btn" onClick={add}>Add task</button>
      </div>
    </div>
    <div className="filters">
      {["all", "todo", "doing", "done"].map(f => <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "all" ? "All" : f}</button>)}
    </div>
    <div className="card">
      {visible.length === 0 && <p className="sub">No tasks in this view.</p>}
      {visible.map(t => <div className={`task ${t.status}`} key={t.id}>
        {editing === t.id
          ? <><input className="input" value={editTitle} onChange={e => setEditTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && saveEdit()} autoFocus /><button className="btn" onClick={saveEdit}>Save</button><button className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></>
          : <>
            <span className={`badge ${t.status}`}>{t.status}</span>
            <span className="t-title">{t.title}</span>
            <span className="badge">{t.priority}</span>
            <button className="btn ghost" onClick={() => { setEditing(t.id); setEditTitle(t.title); }}>Edit</button>
            <button className="btn ghost" onClick={() => cycle(t.id)}>Advance</button>
            <button className="btn danger" onClick={() => del(t.id)}>Delete</button>
          </>}
      </div>)}
    </div>
  </main>;
}
