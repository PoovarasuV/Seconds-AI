import { useMemo, useState } from "react";
const seedUsers = [
  { id: 1, name: "Ava Chen", email: "ava@example.com", plan: "Pro", status: "active", revenue: 129 },
  { id: 2, name: "Liam Ortiz", email: "liam@example.com", plan: "Free", status: "pending", revenue: 0 },
  { id: 3, name: "Mia Novak", email: "mia@example.com", plan: "Pro", status: "active", revenue: 129 },
  { id: 4, name: "Noah Kim", email: "noah@example.com", plan: "Team", status: "failed", revenue: 0 },
  { id: 5, name: "Zoe Ali", email: "zoe@example.com", plan: "Free", status: "active", revenue: 0 },
  { id: 6, name: "Eli Ross", email: "eli@example.com", plan: "Team", status: "active", revenue: 299 }
];
const weekly = [42, 58, 51, 67, 74, 69, 88];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export default function App() {
  const [view, setView] = useState("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const users = useMemo(() => seedUsers.filter(u => (statusFilter === "all" || u.status === statusFilter) && (u.name + u.email).toLowerCase().includes(query.toLowerCase())), [query, statusFilter]);
  const revenue = seedUsers.filter(u => u.status === "active").reduce((n, u) => n + u.revenue, 0);
  const max = Math.max(...weekly);
  const nav = (label, key) => <button key={key} className={view === key ? "on" : ""} onClick={() => setView(key)}>{label}</button>;
  return <div className="layout">
    <aside className="sidebar"><h1>SECONDS ADMIN</h1>{nav("Overview", "overview")}{nav("Users", "users")}{nav("Revenue", "revenue")}{nav("Settings", "settings")}</aside>
    <main className="main">
      {view === "overview" && <>
        <div className="topbar"><h2>Dashboard overview</h2><input className="search" placeholder="Search…" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="stats">
          <div className="stat"><b>{seedUsers.length}</b><span>Total users</span></div>
          <div className="stat"><b>{seedUsers.filter(u => u.status === "active").length}</b><span>Active</span></div>
          <div className="stat"><b>${revenue}</b><span>MRR</span></div>
          <div className="stat"><b>{seedUsers.filter(u => u.plan === "Team").length}</b><span>Team plans</span></div>
        </div>
        <div className="panel"><h3>Weekly signups</h3><div className="bars">{weekly.map((v, i) => <div key={i} className="bar" style={{ height: `${(v / max) * 100}%` }}><span>{v}</span></div>)}</div><div style={{ display: "flex" }}>{days.map(d => <span key={d} className="bar-label" style={{ flex: 1 }}>{d}</span>)}</div></div>
      </>}
      {view === "users" && <>
        <div className="topbar"><h2>Users</h2><input className="search" placeholder="Search users…" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>{["all", "active", "pending", "failed"].map(s => <button key={s} className={`pill ${statusFilter === s ? "active" : ""}`} style={{ cursor: "pointer", padding: "6px 14px" }} onClick={() => setStatusFilter(s)}>{s}</button>)}</div>
        <div className="panel"><table><thead><tr><th>Name</th><th>Email</th><th>Plan</th><th>Status</th><th>Revenue</th></tr></thead><tbody>
          {users.map(u => <tr key={u.id}><td><b>{u.name}</b></td><td>{u.email}</td><td>{u.plan}</td><td><span className={`pill ${u.status}`}>{u.status}</span></td><td>${u.revenue}/mo</td></tr>)}
          {users.length === 0 && <tr><td colSpan={5} style={{ textAlign: "center", color: "#888" }}>No users match.</td></tr>}
        </tbody></table></div>
      </>}
      {view === "revenue" && <>
        <div className="topbar"><h2>Revenue</h2></div>
        <div className="stats"><div className="stat"><b>${revenue}</b><span>Monthly recurring</span></div><div className="stat"><b>${revenue * 12}</b><span>Annualized</span></div><div className="stat"><b>{Math.round(revenue / Math.max(1, seedUsers.filter(u => u.status === "active").length))}</b><span>Avg per user</span></div></div>
        <div className="panel"><h3>Revenue by plan</h3>{["Free", "Pro", "Team"].map(p => { const n = seedUsers.filter(u => u.plan === p && u.status === "active").length; return <div key={p} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #f0f0f0", fontSize: 13 }}><span>{p}</span><b>{n} subscribers</b></div>; })}</div>
      </>}
      {view === "settings" && <>
        <div className="topbar"><h2>Settings</h2></div>
        <div className="panel"><h3>Workspace</h3><p style={{ fontSize: 13, color: "#666", lineHeight: 1.8 }}>Admin preferences, notification routing and API keys are managed here in a production deployment. This demo shows the settings surface only — no credentials are stored or exposed.</p></div>
      </>}
    </main>
  </div>;
}
