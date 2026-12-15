import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.join(__dirname, "data", "db.json");
const PORT = Number(process.env.PORT || 4173);
const app = express();
app.use(express.json());

function readDb() {
  try { return JSON.parse(fs.readFileSync(DB, "utf8")); } catch { return []; }
}
function writeDb(data) { fs.writeFileSync(DB, JSON.stringify(data, null, 2)); }

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "seconds-fullstack-api" }));
app.get("/api/notes", (_req, res) => res.json(readDb()));
app.post("/api/notes", (req, res) => {
  const title = String(req.body?.title || "").trim();
  if (!title || title.length > 200) return res.status(400).json({ error: "Title is required (max 200 chars)." });
  const notes = readDb();
  const note = { id: Date.now(), title, done: false, createdAt: new Date().toISOString() };
  notes.unshift(note);
  writeDb(notes);
  res.status(201).json(note);
});
app.patch("/api/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const notes = readDb();
  const note = notes.find(n => n.id === id);
  if (!note) return res.status(404).json({ error: "Note not found." });
  if (typeof req.body?.done === "boolean") note.done = req.body.done;
  if (typeof req.body?.title === "string" && req.body.title.trim()) note.title = req.body.title.trim().slice(0, 200);
  writeDb(notes);
  res.json(note);
});
app.delete("/api/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const notes = readDb();
  if (!notes.some(n => n.id === id)) return res.status(404).json({ error: "Note not found." });
  writeDb(notes.filter(n => n.id !== id));
  res.json({ ok: true });
});
app.use((err, _req, res, _next) => res.status(500).json({ error: "Internal server error." }));
app.listen(PORT, "127.0.0.1", () => console.log(`Notes API listening on http://127.0.0.1:${PORT}`));
