import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs/promises";
import net from "node:net";

const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const MAX_LOG_CHARS = 120_000;
const MAX_PORT_ATTEMPTS = 3;
const INSTALL_TIMEOUT_MS = Number(process.env.PREVIEW_INSTALL_TIMEOUT_MS || 300_000);
const READY_TIMEOUT_MS = Number(process.env.PREVIEW_READY_TIMEOUT_MS || 180_000);

const previews = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function resolvePreviewDir(workspaceRoot, projectId) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  const root = path.resolve(workspaceRoot);
  const dir = path.resolve(root, projectId);
  if (!dir.startsWith(root + path.sep)) throw httpError("Invalid workspace path.");
  return dir;
}

function npmCommand() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

// Minimal environment for generated (untrusted) dev servers: no SECONDS secrets
// such as GEMINI_API_KEY or OPENHANDS_API_KEY are forwarded to preview processes.
export function childEnv(port = 0) {
  const env = {};
  const passthrough = [
    "PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "TEMP", "TMP",
    "LANG", "LC_ALL", "LC_CTYPE", "TERM", "COLORTERM", "CI", "SystemRoot"
  ];
  for (const key of passthrough) if (process.env[key]) env[key] = process.env[key];
  if (port > 0) {
    env.PORT = String(port);
    env.HOST = "127.0.0.1";
  }
  env.BROWSER = "none";
  return env;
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

function recentLogText(rec, maxChars = 4000) {
  return rec.logs.map(entry => entry.text).join("").slice(-maxChars);
}

function detectFramework(pkg) {
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const has = name => Boolean(deps[name]);
  if (has("next")) return { name: "Next.js", kind: "next" };
  if (has("vite") || has("@sveltejs/kit")) return { name: "Vite", kind: "vite" };
  if (has("nuxt") || has("nuxt3")) return { name: "Nuxt", kind: "nuxt" };
  if (has("@remix-run/dev")) return { name: "Remix", kind: "remix" };
  if (has("astro")) return { name: "Astro", kind: "astro" };
  if (has("react-scripts")) return { name: "Create React App", kind: "cra" };
  if (has("@angular/cli")) return { name: "Angular", kind: "angular" };
  if (has("vue") || has("svelte") || has("react") || has("express") || has("fastify")) {
    return { name: "Node.js", kind: "generic" };
  }
  return { name: "Node.js", kind: "generic" };
}

function chooseDevCommand(pkg, framework) {
  const scripts = pkg.scripts || {};
  const port = "{port}";
  const candidates = [];
  switch (framework.kind) {
    case "next":
      candidates.push({ script: "dev", args: ["run", "dev", "--", "-p", port, "-H", "127.0.0.1"] });
      break;
    case "vite":
      candidates.push({ script: "dev", args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", port, "--strictPort"] });
      break;
    case "nuxt":
      candidates.push({ script: "dev", args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", port] });
      break;
    case "astro":
      candidates.push({ script: "dev", args: ["run", "dev", "--", "--host", "127.0.0.1", "--port", port] });
      break;
    case "angular":
      candidates.push({ script: "start", args: ["run", "start", "--", "--host", "127.0.0.1", "--port", port] });
      break;
    case "cra":
      candidates.push({ script: "start", args: ["run", "start"] });
      break;
    case "remix":
      candidates.push({ script: "dev", args: ["run", "dev"] });
      break;
    default:
      break;
  }
  if (scripts.dev) candidates.push({ script: "dev", args: ["run", "dev"] });
  if (scripts.start) candidates.push({ script: "start", args: ["run", "start"] });
  if (scripts.serve) candidates.push({ script: "serve", args: ["run", "serve"] });
  const chosen = candidates.find(c => scripts[c.script]);
  if (!chosen) {
    throw httpError(
      "This project has no runnable dev/start script. Add a \"dev\" or \"start\" script to package.json, or ask SECONDS AI to generate a runnable app.",
      400
    );
  }
  return chosen;
}

function allocatePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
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

async function runNpmInstall(projectDir, rec) {
  rec.phase = "installing";
  pushLog(rec, "system", "\n[preview] node_modules not found — running npm install…\n");
  await new Promise((resolve, reject) => {
    const child = spawn(npmCommand(), ["install", "--no-audit", "--no-fund"], {
      cwd: projectDir,
      env: childEnv(0),
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32"
    });
    rec.installChild = child;
    child.stdout.on("data", chunk => pushLog(rec, "stdout", chunk));
    child.stderr.on("data", chunk => pushLog(rec, "stderr", chunk));
    const timer = setTimeout(() => {
      killTree(child);
      reject(httpError(`npm install timed out after ${Math.round(INSTALL_TIMEOUT_MS / 1000)}s.`, 504));
    }, INSTALL_TIMEOUT_MS);
    child.on("error", error => {
      clearTimeout(timer);
      reject(httpError(`Could not run npm install: ${error.message}`, 500));
    });
    child.on("close", code => {
      clearTimeout(timer);
      rec.installChild = null;
      if (code === 0) resolve();
      else reject(httpError(`npm install failed with exit code ${code}. Check the preview logs for details.`, 502));
    });
  });
}

async function waitForReady(rec, url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (rec.intentionalStop) throw httpError("Preview startup was cancelled.", 499);
    if (rec.childExited) return "exited";
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      // Any HTTP response means the server is accepting connections.
      if (response.status < 600) return "ready";
    } catch { /* not ready yet */ }
    await sleep(900);
  }
  throw httpError(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for the dev server to respond. Check the preview logs.`, 504);
}

function publicStatus(rec, alreadyRunning = false) {
  if (!rec) return { status: "stopped", phase: null, previewUrl: null, port: null, framework: null, startupError: null };
  return {
    status: rec.status,
    phase: rec.phase,
    previewUrl: rec.previewUrl,
    port: rec.port,
    framework: rec.framework,
    startupError: rec.startupError,
    startedAt: rec.startedAt,
    alreadyRunning
  };
}

export async function startPreview(projectId, projectDir) {
  const existing = previews.get(projectId);
  if (existing && (existing.status === "starting" || existing.status === "running")) {
    return publicStatus(existing, true);
  }
  if (existing) await stopRecord(existing);

  const rec = {
    projectId,
    projectDir,
    status: "starting",
    phase: "checking",
    port: null,
    previewUrl: null,
    framework: null,
    startupError: null,
    logs: [],
    logChars: 0,
    child: null,
    installChild: null,
    childExited: false,
    intentionalStop: false,
    startedAt: Date.now()
  };
  previews.set(projectId, rec);

  try {
    await fs.access(path.join(projectDir, "package.json")).catch(() => {
      throw httpError("This project does not have a package.json yet. Ask SECONDS AI to generate a runnable application first.", 400);
    });
    const pkg = JSON.parse(await fs.readFile(path.join(projectDir, "package.json"), "utf8"));
    const framework = detectFramework(pkg);
    rec.framework = framework.name;

    const hasNodeModules = await fs.access(path.join(projectDir, "node_modules")).then(() => true).catch(() => false);
    if (!hasNodeModules) await runNpmInstall(projectDir, rec);

    const devCommand = chooseDevCommand(pkg, framework);

    let lastFailure = null;
    for (let attempt = 0; attempt < MAX_PORT_ATTEMPTS; attempt += 1) {
      const port = await allocatePort();
      rec.port = port;
      rec.previewUrl = `http://127.0.0.1:${port}`;
      rec.phase = "starting";
      rec.childExited = false;
      rec.status = "starting";

      const finalArgs = devCommand.args.map(arg => (arg === "{port}" ? String(port) : arg));
      const child = spawn(npmCommand(), finalArgs, {
        cwd: projectDir,
        env: childEnv(port),
        stdio: ["ignore", "pipe", "pipe"],
        detached: process.platform !== "win32"
      });
      rec.child = child;
      child.stdout.on("data", chunk => pushLog(rec, "stdout", chunk));
      child.stderr.on("data", chunk => pushLog(rec, "stderr", chunk));
      child.on("error", error => {
        rec.childExited = true;
        pushLog(rec, "system", `\n[preview] failed to spawn dev server: ${error.message}\n`);
      });
      child.on("exit", (code, signal) => {
        rec.childExited = true;
        rec.exitCode = code;
        pushLog(rec, "system", `\n[preview] dev server exited (code ${code ?? "null"}, signal ${signal ?? "none"})\n`);
        if (!rec.intentionalStop && (rec.status === "starting" || rec.status === "running")) {
          rec.status = "error";
          rec.phase = "error";
          rec.startupError = `The development server exited unexpectedly (code ${code ?? signal ?? "unknown"}). Check the preview logs.`;
        }
      });

      try {
        const outcome = await waitForReady(rec, rec.previewUrl, READY_TIMEOUT_MS);
        if (outcome === "ready") {
          rec.status = "running";
          rec.phase = "running";
          pushLog(rec, "system", `\n[preview] ready at ${rec.previewUrl}\n`);
          return publicStatus(rec);
        }
        lastFailure = new Error(`The development server exited before becoming ready.\n${recentLogText(rec, 2000)}`);
        const tail = recentLogText(rec, 2000);
        if (/EADDRINUSE|address already in use|port \d+ is already in use/i.test(tail) && attempt < MAX_PORT_ATTEMPTS - 1) {
          await killTree(child);
          rec.child = null;
          continue;
        }
        throw lastFailure;
      } catch (error) {
        if (rec.child && !rec.childExited) await killTree(rec.child);
        rec.child = null;
        throw error;
      }
    }
    throw lastFailure || httpError("Could not allocate a free port for the preview.", 503);
  } catch (error) {
    rec.status = "error";
    rec.phase = "error";
    rec.startupError = error.message || "Preview failed to start.";
    await cleanupChildren(rec);
    return publicStatus(rec);
  }
}

async function cleanupChildren(rec) {
  rec.intentionalStop = true;
  if (rec.installChild) await killTree(rec.installChild);
  if (rec.child) await killTree(rec.child);
  rec.installChild = null;
  rec.child = null;
}

async function stopRecord(rec) {
  if (!rec) return;
  rec.intentionalStop = true;
  await cleanupChildren(rec);
  if (rec.status === "starting" || rec.status === "running") {
    rec.status = "stopped";
    rec.phase = null;
  }
}

export async function stopPreview(projectId) {
  const rec = previews.get(projectId);
  if (!rec) return { status: "stopped" };
  await stopRecord(rec);
  return publicStatus(rec);
}

export function getPreviewStatus(projectId) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  return publicStatus(previews.get(projectId));
}

export function getPreviewLogs(projectId, limit = 200) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  const rec = previews.get(projectId);
  if (!rec) return { status: "stopped", logs: [] };
  return { status: rec.status, logs: rec.logs.slice(-limit) };
}

export async function stopAllPreviews() {
  await Promise.all([...previews.values()].map(stopRecord));
}

process.on("exit", () => {
  for (const rec of previews.values()) {
    try {
      if (rec.child && rec.child.pid) process.kill(-rec.child.pid, "SIGKILL");
      if (rec.installChild && rec.installChild.pid) process.kill(-rec.installChild.pid, "SIGKILL");
    } catch { /* best effort */ }
  }
});
