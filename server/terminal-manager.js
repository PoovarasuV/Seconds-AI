import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { childEnv } from "./preview-manager.js";

const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const SCRIPT_NAME_RE = /^[a-zA-Z0-9:_-]{1,40}$/;
const MAX_LOG_CHARS = 150_000;
const DEFAULT_TIMEOUT_MS = Number(process.env.TERMINAL_TIMEOUT_MS || 180_000);
const INSTALL_TIMEOUT_MS = Number(process.env.TERMINAL_INSTALL_TIMEOUT_MS || 300_000);

// Commands the terminal is allowed to run. Anything else is rejected.
// "script" entries are resolved against the project's own package.json scripts.
const ALLOWED_COMMANDS = new Map([
  ["install", { label: "npm install", kind: "install", timeoutMs: INSTALL_TIMEOUT_MS }],
  ["build", { label: "npm run build", kind: "script", name: "build" }],
  ["test", { label: "npm test", kind: "test" }],
  ["lint", { label: "npm run lint", kind: "script", name: "lint" }],
  ["typecheck", { label: "npm run typecheck", kind: "script", name: "typecheck" }],
  ["dev", { label: "npm run dev", kind: "script", name: "dev" }],
  ["preview", { label: "npm run preview", kind: "script", name: "preview" }]
]);

const runs = new Map(); // projectId -> run record

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function pushLog(rec, stream, chunk) {
  const text = chunk.toString();
  rec.logs.push({ stream, text, at: new Date().toISOString() });
  rec.logChars += text.length;
  while (rec.logChars > MAX_LOG_CHARS && rec.logs.length) {
    rec.logChars -= rec.logs[0].text.length;
    rec.logs.shift();
  }
}

function npmCommand() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

function killTree(child) {
  return new Promise(resolve => {
    if (!child || child.killed || child.exitCode !== null) return resolve();
    let settled = false;
    const finish = () => { if (!settled) { settled = true; resolve(); } };
    child.once("exit", finish);
    try {
      if (process.platform !== "win32" && child.pid) process.kill(-child.pid, "SIGTERM");
      else child.kill("SIGTERM");
    } catch {
      try { child.kill("SIGTERM"); } catch { /* already gone */ }
    }
    setTimeout(() => {
      try {
        if (process.platform !== "win32" && child.pid) process.kill(-child.pid, "SIGKILL");
        else child.kill("SIGKILL");
      } catch { /* already gone */ }
      finish();
    }, 5000).unref();
  });
}

async function readPackageScripts(projectDir) {
  try {
    const pkg = JSON.parse(await fs.readFile(path.join(projectDir, "package.json"), "utf8"));
    return pkg.scripts || {};
  } catch {
    return null;
  }
}

// Resolves a user-facing command key to concrete npm argv, enforcing the allowlist.
export async function resolveCommand(projectDir, commandKey) {
  if (typeof commandKey !== "string" || !commandKey) throw httpError("Missing command.");
  const key = commandKey.trim();

  // Direct allowlisted keys.
  const direct = ALLOWED_COMMANDS.get(key);
  if (direct) {
    if (direct.kind === "script") {
      const scripts = await readPackageScripts(projectDir);
      if (!scripts) throw httpError("This project has no package.json.", 400);
      if (!scripts[direct.name]) {
        throw httpError(`This project does not define a "${direct.name}" script.`, 400);
      }
      return { label: direct.label, args: ["run", direct.name], timeoutMs: direct.timeoutMs || DEFAULT_TIMEOUT_MS };
    }
    if (direct.kind === "test") {
      const scripts = await readPackageScripts(projectDir);
      if (!scripts) throw httpError("This project has no package.json.", 400);
      if (scripts.test) return { label: "npm test", args: ["test"], timeoutMs: DEFAULT_TIMEOUT_MS };
      throw httpError("This project does not define a \"test\" script.", 400);
    }
    if (direct.kind === "install") {
      return { label: "npm install", args: ["install", "--no-audit", "--no-fund"], timeoutMs: direct.timeoutMs };
    }
  }

  // "npm run <script>" where <script> exists in the project's package.json.
  const runMatch = /^npm\s+run\s+([a-zA-Z0-9:_-]{1,40})$/.exec(key);
  if (runMatch) {
    const name = runMatch[1];
    if (/^(pre|post)/i.test(name)) throw httpError("Lifecycle hook scripts cannot be run from the terminal.", 400);
    const scripts = await readPackageScripts(projectDir);
    if (!scripts) throw httpError("This project has no package.json.", 400);
    if (!scripts[name]) throw httpError(`Unknown script "${name}" — it is not defined in package.json.`, 400);
    return { label: `npm run ${name}`, args: ["run", name], timeoutMs: DEFAULT_TIMEOUT_MS };
  }

  throw httpError(
    "Command not allowed. Supported commands: npm install, npm run build, npm test, npm run lint, npm run dev, and other scripts defined in the project's package.json.",
    400
  );
}

export async function runTerminalCommand(projectId, projectDir, commandKey) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  const existing = runs.get(projectId);
  if (existing && existing.status === "running") {
    throw httpError("A command is already running for this project. Stop it before starting another.", 409);
  }

  const resolved = await resolveCommand(projectDir, commandKey);
  const rec = {
    projectId,
    command: resolved.label,
    status: "running",
    exitCode: null,
    startedAt: Date.now(),
    finishedAt: null,
    durationMs: null,
    logs: [],
    logChars: 0,
    child: null,
    intentionalStop: false
  };
  runs.set(projectId, rec);

  await new Promise(resolve => {
    const child = spawn(npmCommand(), resolved.args, {
      cwd: projectDir,
      env: childEnv(0),
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32"
    });
    rec.child = child;
    pushLog(rec, "system", `\n$ ${resolved.label}\n`);

    child.stdout.on("data", chunk => pushLog(rec, "stdout", chunk));
    child.stderr.on("data", chunk => pushLog(rec, "stderr", chunk));
    child.on("error", error => {
      pushLog(rec, "system", `\n[terminal] failed to start: ${error.message}\n`);
      rec.status = "error";
      rec.finishedAt = Date.now();
      rec.durationMs = rec.finishedAt - rec.startedAt;
      resolve();
    });

    const timer = setTimeout(() => {
      pushLog(rec, "system", `\n[terminal] timed out after ${Math.round(resolved.timeoutMs / 1000)}s — terminating process.\n`);
      killTree(child);
    }, resolved.timeoutMs);

    child.on("close", code => {
      clearTimeout(timer);
      rec.child = null;
      rec.exitCode = code;
      rec.finishedAt = Date.now();
      rec.durationMs = rec.finishedAt - rec.startedAt;
      if (rec.intentionalStop) rec.status = "stopped";
      else if (code === 0) rec.status = "done";
      else rec.status = "error";
      pushLog(rec, "system", `\n[terminal] exited with code ${code ?? "null"} in ${(rec.durationMs / 1000).toFixed(1)}s\n`);
      resolve();
    });
  });

  return publicStatus(rec);
}

function publicStatus(rec) {
  if (!rec) return { status: "idle", command: null, exitCode: null, durationMs: null, logs: [] };
  return {
    status: rec.status,
    command: rec.command,
    exitCode: rec.exitCode,
    durationMs: rec.durationMs,
    startedAt: rec.startedAt,
    finishedAt: rec.finishedAt,
    logs: rec.logs.slice(-250)
  };
}

export function getTerminalStatus(projectId) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  return publicStatus(runs.get(projectId));
}

export async function stopTerminalCommand(projectId) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  const rec = runs.get(projectId);
  if (!rec || rec.status !== "running") return { status: rec?.status || "idle" };
  rec.intentionalStop = true;
  if (rec.child) await killTree(rec.child);
  return publicStatus(rec);
}

export async function stopAllTerminalCommands() {
  await Promise.all([...runs.values()].filter(r => r.status === "running").map(async rec => {
    rec.intentionalStop = true;
    if (rec.child) await killTree(rec.child);
  }));
}
