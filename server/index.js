import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import archiver from "archiver";
import {
  startPreview,
  stopPreview,
  getPreviewStatus,
  getPreviewLogs,
  resolvePreviewDir,
  stopAllPreviews
} from "./preview-manager.js";
import {
  resolveProjectDir,
  safeProjectPath,
  listProjectFiles,
  readProjectFile,
  writeProjectFile,
  createProjectFolder,
  renameProjectPath,
  deleteProjectPath
} from "./project-fs.js";
import {
  runTerminalCommand,
  getTerminalStatus,
  stopTerminalCommand,
  stopAllTerminalCommands
} from "./terminal-manager.js";

const app = express();
const PORT = Number(process.env.PORT || 8788);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_URL = process.env.APP_URL || "http://localhost:5180";
const OPENHANDS_URL = (process.env.OPENHANDS_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const WORKSPACE_ROOT = path.resolve(process.cwd(), process.env.OPENHANDS_WORKSPACE_ROOT || "workspace/projects");
const MAX_FILES = 150;
const MAX_FILE_BYTES = 250_000;
const MAX_PROJECT_BYTES = 2_000_000;

app.use(cors({ origin: [APP_URL, "http://localhost:5180", "http://127.0.0.1:5180"] }));
app.use(express.json({ limit: "3mb" }));

const FileSchema = z.object({
  path: z.string().min(1).max(240),
  content: z.string().max(MAX_FILE_BYTES)
});
const AgentSchema = z.object({
  projectId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  prompt: z.string().min(4).max(12000),
  mode: z.enum(["build", "explain", "fix"]).default("build"),
  files: z.array(FileSchema).max(MAX_FILES)
});

function safeRelativePath(value) {
  if (typeof value !== "string" || !value || value.length > 240) return false;
  if (value.includes("\0") || value.startsWith("/") || value.startsWith("\\") || /^[a-zA-Z]:/.test(value)) return false;
  const parts = value.replace(/\\/g, "/").split("/");
  return parts.every(part => part && part !== "." && part !== "..") &&
    !parts.some(part => ["node_modules", ".git", ".venv", ".venv-openhands"].includes(part) || part.startsWith(".env"));
}

async function removeDirContents(dir) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
}

async function writeProjectSnapshot(dir, files) {
  let total = 0;
  for (const file of files) {
    if (!safeRelativePath(file.path)) throw new Error(`Unsafe project file path rejected: ${file.path}`);
    total += Buffer.byteLength(file.content, "utf8");
    if (total > MAX_PROJECT_BYTES) throw new Error("Project snapshot exceeds the 2 MB local agent limit.");
  }
  await removeDirContents(dir);
  for (const file of files) {
// Writes project files without wiping the directory so node_modules and other
// generated artifacts (e.g. installed dependencies) survive preview restarts.
async function syncProjectFiles(dir, files) {
  let total = 0;
  for (const file of files) {
    if (!safeRelativePath(file.path)) throw new Error(`Unsafe project file path rejected: ${file.path}`);
    total += Buffer.byteLength(file.content, "utf8");
    if (total > MAX_PROJECT_BYTES) throw new Error("Project snapshot exceeds the 2 MB local agent limit.");
  }
  await fs.mkdir(dir, { recursive: true });
  for (const file of files) {
    const target = path.resolve(dir, file.path.replace(/\\/g, "/"));
    if (!target.startsWith(dir + path.sep)) throw new Error("Project file path escaped the workspace.");
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, file.content, "utf8");
  }
}

    const normalizedPath = file.path.replace(/\\/g, "/");
    const target = path.resolve(dir, normalizedPath);
    if (!target.startsWith(dir + path.sep)) throw new Error("Project file path escaped the workspace.");
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, file.content, "utf8");
  }
}

async function collectProjectFiles(dir) {
  const results = [];
  let total = 0;
  const ignored = new Set(["node_modules", ".git", ".next", "dist", "build", ".venv", ".venv-openhands", "__pycache__"]);
  async function walk(current) {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      if (ignored.has(entry.name) || entry.name === ".env") continue;
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(absolute);
      else if (entry.isFile() && !entry.name.startsWith(".env")) {
        const stat = await fs.stat(absolute);
        if (stat.size > MAX_FILE_BYTES || results.length >= MAX_FILES || total + stat.size > MAX_PROJECT_BYTES) continue;
        const relative = path.relative(dir, absolute).split(path.sep).join("/");
        if (!safeRelativePath(relative)) continue;
        const content = await fs.readFile(absolute, "utf8").catch(() => null);
        if (content === null) continue;
        total += stat.size;
        results.push({ path: relative, content });
      }
    }
  }
  await walk(dir);
  return results;
}

async function checkOpenHands() {
  try {
    const response = await fetch(`${OPENHANDS_URL}/health`, { signal: AbortSignal.timeout(2500) });
    return response.ok;
  } catch {
    return false;
  }
}

function runOpenHandsAgent(payload, workingDir) {
  return new Promise((resolve, reject) => {
    const python = process.env.OPENHANDS_PYTHON || "python3";
    const script = path.join(__dirname, "openhands", "run_agent.py");
    const child = spawn(python, [script], {
      cwd: process.cwd(),
      env: { ...process.env, PYTHONUNBUFFERED: "1" },
      stdio: ["pipe", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeoutMs = Number(process.env.OPENHANDS_TIMEOUT_SECONDS || 900) * 1000 + 30000;
    const timer = setTimeout(() => {
      if (!settled) {
        child.kill("SIGTERM");
        settled = true;
        reject(new Error("OpenHands timed out. Try a smaller task or increase OPENHANDS_TIMEOUT_SECONDS."));
      }
    }, timeoutMs);
    child.stdout.on("data", chunk => { stdout = (stdout + chunk.toString()).slice(-20000); });
    child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString()).slice(-12000); });
    child.on("error", error => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      reject(new Error(`Could not start the OpenHands Python bridge: ${error.message}`));
    });
    child.on("close", code => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
      let result;
      try { result = JSON.parse(lines[lines.length - 1] || "{}"); }
      catch { return reject(new Error(`OpenHands bridge returned an unreadable response. ${stderr.slice(-1200)}`)); }
      if (code !== 0 || !result.ok) {
        return reject(new Error(result.error || `OpenHands exited with code ${code}. ${stderr.slice(-1200)}`));
      }
      resolve({ ...result, stderr: stderr.slice(-3000) });
    });
    child.stdin.end(JSON.stringify({ ...payload, working_dir: workingDir }));
  });
}

async function gemini(prompt, systemInstruction = "") {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  if (!apiKey) {
    const error = new Error("Gemini is not configured. Add GEMINI_API_KEY to the server .env file.");
    error.status = 503;
    throw error;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.25, responseMimeType: "application/json" }
        })
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.error?.message || `Gemini request failed (${response.status})`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    const text = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    if (!text) throw new Error("Gemini returned an empty response.");
    return { text, usage: payload.usageMetadata || null, model };
  } finally {
    clearTimeout(timeout);
  }
}

function parseJson(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  return JSON.parse(cleaned);
}

app.get("/api/health", async (_req, res) => {
  const openHandsReady = await checkOpenHands();
  res.json({
    ok: true,
    product: "SECONDS",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    agentConfigured: Boolean(process.env.OPENHANDS_API_KEY && process.env.GEMINI_API_KEY),
    openHandsReady,
    ready: Boolean(process.env.GEMINI_API_KEY && process.env.OPENHANDS_API_KEY && openHandsReady)
  });
});

app.post("/api/agent/run", async (req, res) => {
  const parsed = AgentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid agent request.", details: parsed.error.flatten() });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: "Add the server-side AI key to .env first." });
  if (!process.env.OPENHANDS_API_KEY) return res.status(503).json({ error: "Agent service authentication is not configured on the server." });
  try {
    const { projectId, prompt, mode, files } = parsed.data;
    const openHandsReady = await checkOpenHands();
    if (!openHandsReady) {
      return res.status(503).json({ error: "The local agent service is not running. Start the agent service in a second terminal." });
    }
    const projectDir = path.resolve(WORKSPACE_ROOT, projectId);
    if (!projectDir.startsWith(WORKSPACE_ROOT + path.sep)) return res.status(400).json({ error: "Invalid workspace path." });
    await fs.mkdir(WORKSPACE_ROOT, { recursive: true });
    await writeProjectSnapshot(projectDir, files);
    const workingDir = path.relative(process.cwd(), projectDir).split(path.sep).join("/");
    const agentResult = await runOpenHandsAgent({ prompt, mode }, workingDir);
    const updatedFiles = await collectProjectFiles(projectDir);
    res.json({
      message: agentResult.message || "Your project changes are ready.",
      files: updatedFiles,
      changedFileCount: updatedFiles.length,
      modelLabel: "SECONDS AI",
      eventCount: agentResult.eventCount || 0
    });
  } catch (error) {
    console.error("[seconds:agent]", error.message);
    res.status(502).json({ error: error.message || "OpenHands could not complete the task." });
  }
});

// Kept as an explicit direct Gemini utility for structured documentation and analysis.
// Application coding tasks use /api/agent/run (OpenHands + Gemini), not this endpoint.
app.post("/api/generate", async (req, res) => {
  return res.status(410).json({ error: "Direct code generation is disabled. SECONDS coding tasks run through the OpenHands agent." });
});

app.post("/api/inspect", async (req, res) => {
  const files = z.array(FileSchema).max(MAX_FILES).safeParse(req.body?.files);
  if (!files.success) return res.status(400).json({ error: "Invalid project files." });
  const findings = [];
  for (const f of files.data) {
    const ext = f.path.split(".").pop();
    if (["js","jsx","ts","tsx"].includes(ext)) {
      if (/dangerouslySetInnerHTML/.test(f.content)) findings.push({ severity:"high", title:"Unsafe HTML injection API", file:f.path, detail:"Review sanitization before rendering untrusted HTML.", fix:"Prefer normal React rendering or sanitize trusted HTML with a maintained sanitizer." });
      if (/\beval\s*\(/.test(f.content)) findings.push({ severity:"high", title:"Dynamic code evaluation", file:f.path, detail:"eval() can execute attacker-controlled code.", fix:"Replace eval() with explicit parsing or a safe mapping." });
      if (/console\.log/.test(f.content)) findings.push({ severity:"low", title:"Debug logging remains", file:f.path, detail:"Console output may expose implementation details.", fix:"Remove or gate debug logs before release." });
      if (/fetch\s*\(/.test(f.content) && !/\.catch\s*\(|try\s*\{/.test(f.content)) findings.push({ severity:"medium", title:"Review API error handling", file:f.path, detail:"A fetch call may not handle network or HTTP failures.", fix:"Check response.ok and handle rejected requests." });
    }
    if (f.content.includes("TODO") || f.content.includes("IMPLEMENT")) findings.push({ severity:"low", title:"Incomplete implementation marker", file:f.path, detail:"This file contains TODO/IMPLEMENT markers.", fix:"Complete and test the marked functionality." });
  }
  if (!files.data.some(f => f.path === "package.json")) findings.push({ severity:"medium", title:"Missing package manifest", file:"/", detail:"No package.json found in supplied project.", fix:"Add a package manifest with explicit dependencies and scripts." });
  const score = Math.max(0, 100 - findings.reduce((n, f) => n + ({ high:18, medium:9, low:3 }[f.severity]), 0));
  res.json({ score, findings, checkedFiles: files.data.length, methodology:"Starting at 100; deduct 18 per high, 9 per medium and 3 per low finding. This is a lightweight static heuristic, not a security certification or production-readiness guarantee." });
});

app.post("/api/project-pack", async (req, res) => {
  const files = z.array(FileSchema).max(100).safeParse(req.body?.files);
  if (!files.success || !files.data.length) return res.status(400).json({ error: "Add project files before generating a project pack." });
  try {
    const source = files.data.map(f => `--- ${f.path} ---\n${f.content.slice(0, 5000)}`).join("\n\n").slice(0, 65000);
    const result = await gemini(
      `Analyze this actual source project. Do not invent routes, database tables, authentication, APIs or features. Mark unknowns as "Not detected". Clearly separate implemented, partial and recommended items. Return JSON with keys: abstract, problemStatement, objectives, srs, architecture, apiDocumentation, technologyStack, modules, databaseDesign, functionalRequirements, nonFunctionalRequirements, environmentGuide, setupGuide, testingStrategy, testCases, deploymentGuide, demoScript, vivaQuestions, readme, architectureMermaid, erDiagramMermaid. Each value should be Markdown except architectureMermaid which is Mermaid source. For vivaQuestions use a Markdown Q&A list.\n\nSOURCE:\n${source}`,
      "You are a careful software auditor and technical documentation writer. Base every claim on the provided source. Return only valid JSON."
    );
    const docs = parseJson(result.text);
    res.json({ docs, usage: result.usage });
  } catch (error) {
    console.error("[seconds:project-pack]", error.message);
    res.status(error.status || 502).json({ error: error.message });
  }
});

app.post("/api/project-pack/export", async (req, res) => {
  const parsedFiles = z.array(FileSchema).max(200).safeParse(req.body?.files || []);
  const parsedDocs = z.record(z.string().max(50000)).safeParse(req.body?.docs || {});
  if (!parsedFiles.success || !parsedDocs.success) return res.status(400).json({ error: "Invalid project pack export payload." });
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", 'attachment; filename="SECONDS-Project-Pack.zip"');
  const archive = archiver("zip", { zlib: { level: 8 } });
  archive.on("error", err => { console.error("[seconds:project-pack-export]", err.message); if (!res.headersSent) res.status(500).end(); });
  archive.pipe(res);
  for (const file of parsedFiles.data) {
    if (safeRelativePath(file.path)) archive.append(file.content, { name: `SECONDS-Project-Pack/source-code/${file.path.replace(/\\/g, "/")}` });
  }
  const docs = parsedDocs.data;
  const fileNames = {
    abstract: "abstract.md",
    problemStatement: "problem-statement.md",
    objectives: "objectives-and-scope.md",
    srs: "srs.md",
    architecture: "architecture.md",
    databaseDesign: "database-design.md",
    functionalRequirements: "functional-requirements.md",
    nonFunctionalRequirements: "non-functional-requirements.md",
    environmentGuide: "environment-guide.md",
    apiDocumentation: "api-documentation.md",
    technologyStack: "technology-stack.md",
    modules: "modules.md",
    setupGuide: "setup-guide.md",
    testingStrategy: "testing-strategy.md",
    testCases: "test-cases.md",
    deploymentGuide: "deployment-guide.md",
    demoScript: "demo-script.md",
    vivaQuestions: "viva-questions.md",
    readme: "README.md"
  };
  for (const [key, filename] of Object.entries(fileNames)) {
    if (typeof docs[key] === "string" && docs[key].trim()) {
      archive.append(docs[key], { name: `SECONDS-Project-Pack/documentation/${filename}` });
    }
  }
  if (typeof docs.architectureMermaid === "string" && docs.architectureMermaid.trim()) {
    archive.append(docs.architectureMermaid, { name: "SECONDS-Project-Pack/diagrams/system-architecture.mmd" });
  }
  if (typeof docs.erDiagramMermaid === "string" && docs.erDiagramMermaid.trim()) {
    archive.append(docs.erDiagramMermaid, { name: "SECONDS-Project-Pack/diagrams/er-diagram.mmd" });
  }
  archive.append(
    "# SECONDS Project Pack\n\nGenerated from the source files supplied to SECONDS. Verify all generated documentation against the actual implementation before academic or client submission.\n",
    { name: "SECONDS-Project-Pack/README.md" }
  );
  archive.finalize();
});

app.post("/api/export", (req, res) => {
  const files = z.array(FileSchema).max(200).safeParse(req.body?.files);
  if (!files.success) return res.status(400).json({ error: "Invalid export payload." });
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", 'attachment; filename="seconds-project.zip"');
  const archive = archiver("zip", { zlib: { level: 8 } });
  archive.on("error", err => { console.error("[seconds:export]", err.message); if (!res.headersSent) res.status(500).end(); });
  archive.pipe(res);
  for (const f of files.data) {
    if (!safeRelativePath(f.path)) continue;
    archive.append(f.content, { name: `source-code/${f.path.replace(/\\/g, "/")}` });
  }
  archive.finalize();
});

const PreviewStartSchema = z.object({
  projectId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  files: z.array(FileSchema).max(MAX_FILES).optional()
});
const PreviewIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);

app.post("/api/preview/start", async (req, res) => {
  const parsed = PreviewStartSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid preview request." });
  try {
    const { projectId, files } = parsed.data;
    const projectDir = resolvePreviewDir(WORKSPACE_ROOT, projectId);
    if (files?.length) await syncProjectFiles(projectDir, files);
    const result = await startPreview(projectId, projectDir);
    res.json(result);
  } catch (error) {
    console.error("[seconds:preview:start]", error.message);
    res.status(error.status || 500).json({ error: error.message || "Preview failed to start." });
  }
});

app.get("/api/preview/status/:projectId", (req, res) => {
  const parsed = PreviewIdSchema.safeParse(req.params.projectId);
  if (!parsed.success) return res.status(400).json({ error: "Invalid project ID." });
  try {
    res.json(getPreviewStatus(parsed.data));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.post("/api/preview/stop", async (req, res) => {
  const parsed = PreviewStartSchema.pick({ projectId: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid preview request." });
  try {
    res.json(await stopPreview(parsed.data.projectId));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.get("/api/preview/logs/:projectId", (req, res) => {
  const parsed = PreviewIdSchema.safeParse(req.params.projectId);
  if (!parsed.success) return res.status(400).json({ error: "Invalid project ID." });
  try {
    res.json(getPreviewLogs(parsed.data));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.get("/api/projects", async (_req, res) => {
  try {
    await fs.mkdir(WORKSPACE_ROOT, { recursive: true });
    const entries = await fs.readdir(WORKSPACE_ROOT, { withFileTypes: true });
    const projects = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !/^[a-zA-Z0-9_-]{1,80}$/.test(entry.name)) continue;
      const hasPkg = await fs.access(path.join(WORKSPACE_ROOT, entry.name, "package.json")).then(() => true).catch(() => false);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.name);
      const name = isUuid ? `Project ${entry.name.slice(0, 8)}` : entry.name.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
      projects.push({ id: entry.name, name, hasPackageJson: hasPkg });
    }
    res.json({ projects });
  } catch (error) {
    res.status(500).json({ error: error.message || "Could not list projects." });
  }
});

// ---- Project file system (editor + explorer) ----
const ProjectIdParams = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const FilePathBody = z.object({ path: z.string().min(1).max(300) });
const WriteFileBody = z.object({ path: z.string().min(1).max(300), content: z.string().max(600_000) });
const RenameBody = z.object({ from: z.string().min(1).max(300), to: z.string().min(1).max(300) });
const TerminalRunBody = z.object({ projectId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/), command: z.string().min(1).max(120) });

function fsErrorHandler(res, error, fallback) {
  res.status(error.status || 500).json({ error: error.message || fallback });
}

app.get("/api/projects/:projectId/files", async (req, res) => {
  const parsed = ProjectIdParams.safeParse(req.params.projectId);
  if (!parsed.success) return res.status(400).json({ error: "Invalid project ID." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsed.data);
    res.json(await listProjectFiles(dir));
  } catch (error) { fsErrorHandler(res, error, "Could not list project files."); }
});

app.get("/api/projects/:projectId/file", async (req, res) => {
  const parsedId = ProjectIdParams.safeParse(req.params.projectId);
  const parsedPath = FilePathBody.pick({ path: true }).safeParse({ path: req.query.path });
  if (!parsedId.success || !parsedPath.success) return res.status(400).json({ error: "Invalid file request." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsedId.data);
    res.json(await readProjectFile(dir, parsedPath.data.path));
  } catch (error) { fsErrorHandler(res, error, "Could not read file."); }
});

app.put("/api/projects/:projectId/file", async (req, res) => {
  const parsedId = ProjectIdParams.safeParse(req.params.projectId);
  const parsed = WriteFileBody.safeParse(req.body);
  if (!parsedId.success || !parsed.success) return res.status(400).json({ error: "Invalid file payload." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsedId.data);
    res.json(await writeProjectFile(dir, parsed.data.path, parsed.data.content));
  } catch (error) { fsErrorHandler(res, error, "Could not save file."); }
});

app.post("/api/projects/:projectId/folder", async (req, res) => {
  const parsedId = ProjectIdParams.safeParse(req.params.projectId);
  const parsed = FilePathBody.safeParse(req.body);
  if (!parsedId.success || !parsed.success) return res.status(400).json({ error: "Invalid folder request." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsedId.data);
    res.json(await createProjectFolder(dir, parsed.data.path));
  } catch (error) { fsErrorHandler(res, error, "Could not create folder."); }
});

app.post("/api/projects/:projectId/rename", async (req, res) => {
  const parsedId = ProjectIdParams.safeParse(req.params.projectId);
  const parsed = RenameBody.safeParse(req.body);
  if (!parsedId.success || !parsed.success) return res.status(400).json({ error: "Invalid rename request." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsedId.data);
    res.json(await renameProjectPath(dir, parsed.data.from, parsed.data.to));
  } catch (error) { fsErrorHandler(res, error, "Could not rename path."); }
});

app.delete("/api/projects/:projectId/path", async (req, res) => {
  const parsedId = ProjectIdParams.safeParse(req.params.projectId);
  const parsed = FilePathBody.safeParse({ path: req.query.path });
  if (!parsedId.success || !parsed.success) return res.status(400).json({ error: "Invalid delete request." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsedId.data);
    res.json(await deleteProjectPath(dir, parsed.data.path));
  } catch (error) { fsErrorHandler(res, error, "Could not delete path."); }
});

// ---- Terminal (allowlisted project commands) ----
app.post("/api/terminal/run", async (req, res) => {
  const parsed = TerminalRunBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid terminal request." });
  try {
    const dir = resolveProjectDir(WORKSPACE_ROOT, parsed.data.projectId);
    const result = await runTerminalCommand(parsed.data.projectId, dir, parsed.data.command);
    res.json(result);
  } catch (error) { fsErrorHandler(res, error, "Terminal command failed."); }
});

app.get("/api/terminal/status/:projectId", (req, res) => {
  const parsed = ProjectIdParams.safeParse(req.params.projectId);
  if (!parsed.success) return res.status(400).json({ error: "Invalid project ID." });
  try { res.json(getTerminalStatus(parsed.data)); }
  catch (error) { fsErrorHandler(res, error, "Could not read terminal status."); }
});

app.post("/api/terminal/stop", async (req, res) => {
  const parsed = z.object({ projectId: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid terminal request." });
  try { res.json(await stopTerminalCommand(parsed.data.projectId)); }
  catch (error) { fsErrorHandler(res, error, "Could not stop terminal command."); }
});

const dist = path.resolve(__dirname, "../dist");
app.use(express.static(dist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(dist, "index.html"));
});

app.listen(PORT, "127.0.0.1", () => console.log(`SECONDS server listening on http://127.0.0.1:${PORT}`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await Promise.all([stopAllPreviews().catch(() => {}), stopAllTerminalCommands().catch(() => {})]);
    process.exit(0);
  });
}

