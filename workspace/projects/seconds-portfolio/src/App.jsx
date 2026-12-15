import { useState } from "react";
const skills = ["React", "TypeScript", "Node.js", "Python", "PostgreSQL", "Docker", "Figma", "AWS"];
const projects = [
  { title: "Ledgerline", desc: "A double-entry bookkeeping app for freelancers with automated invoicing and tax summaries.", tag: "Fintech · React" },
  { title: "Fieldnote", desc: "Offline-first field data collection for researchers, with sync and photo annotations.", tag: "Mobile · PWA" },
  { title: "Pulseboard", desc: "Real-time team analytics dashboard with anomaly alerts and weekly digests.", tag: "SaaS · Node" }
];
export default function App() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const submit = e => { e.preventDefault(); setSent(true); };
  return <>
    <nav><span className="logo">AM.</span><span><a href="#about">About</a><a href="#skills">Skills</a><a href="#work">Work</a><a href="#contact">Contact</a></span></nav>
    <section className="hero"><h1>Alex Morgan</h1><p>Product engineer building calm, reliable software for teams that ship. I care about clear UX, honest metrics and code that lasts.</p><a className="btn" href="#work">View work</a><a className="btn ghost" href="#contact">Get in touch</a></section>
    <section id="about" className="about"><div className="label">About</div><h2>Engineer, designer, occasional writer.</h2><p>Over the past eight years I have worked across early-stage startups and platform teams, shipping products used by hundreds of thousands of people. I believe the best software disappears into the workflow — it is fast, predictable and quietly delightful. When I am not coding I am trail running, restoring film cameras or writing about engineering practice.</p></section>
    <section id="skills"><div className="label">Skills</div><h2>What I work with</h2><div className="skills">{skills.map(s => <span className="skill" key={s}>{s}</span>)}</div></section>
    <section id="work"><div className="label">Selected work</div><h2>Projects</h2><div className="projects">{projects.map(p => <div className="project" key={p.title}><h3>{p.title}</h3><p>{p.desc}</p><span className="tag">{p.tag}</span></div>)}</div></section>
    <section id="contact"><div className="label">Contact</div><h2>Let's talk</h2>{sent ? <p style={{ color: "#555" }}>Thanks — your message was recorded. I will reply within two business days.</p> : <form className="contact-form" onSubmit={submit}><input placeholder="Your name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /><input placeholder="Email" type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /><textarea placeholder="What are we building?" rows={4} required value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} /><button className="btn" type="submit">Send message</button></form>}</section>
    <footer>© 2026 Alex Morgan · Built with SECONDS</footer>
  </>;
}
