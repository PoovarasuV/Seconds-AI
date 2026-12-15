import path from "node:path";
import fs from "node:fs/promises";

const PROJECT_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const MAX_FILE_BYTES = 500_000;
const MAX_PROJECT_BYTES = 4_000_000;
const MAX_ENTRIES = 500;

// Directories that must never be read, written, renamed or deleted through the API.
const PROTECTED_SEGMENTS = new Set([
  "node_modules", ".git", ".next", "dist", "build", ".venv", ".venv-openhands",
  "__pycache__", ".cache", "coverage", ".turbo", ".vercel", ".netlify"
]);

export function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function resolveProjectDir(workspaceRoot, projectId) {
  if (!PROJECT_ID_RE.test(projectId)) throw httpError("Invalid project ID.");
  const root = path.resolve(workspaceRoot);
  const dir = path.resolve(root, projectId);
  if (!dir.startsWith(root + path.sep)) throw httpError("Invalid workspace path.");
  return dir;
}

// Validates a browser-supplied relative path. Returns normalized posix-style path.
export function safeProjectPath(value, { allowProtected = false } = {}) {
  if (typeof value !== "string" || !value || value.length > 300) {
    throw httpError("Invalid file path.");
  }
  if (value.includes("\0") || value.startsWith("/") || value.startsWith("\\") || /^[a-zA-Z]:/.test(value)) {
    throw httpError("File path must be relative to the project root.");
  }
  const normalized = value.replace(/\\/g, "/").replace(/^\.\//, "");
  const parts = normalized.split("/");
  if (!parts.every(part => part && part !== "." && part !== "..")) {
    throw httpError("File path contains invalid segments.");
  }
  if (!allowProtected) {
    if (parts.some(part => PROTECTED_SEGMENTS.has(part))) {
      throw httpError("This path is inside a protected directory.");
    }
    if (parts.some(part => part === ".env" || part.startsWith(".env."))) {
      throw httpError("Environment files cannot be accessed through the editor.");
    }
  }
  return normalized;
}

function resolveInside(dir, relativePath) {
  const target = path.resolve(dir, relativePath);
  if (target !== dir && !target.startsWith(dir + path.sep)) {
    throw httpError("File path escaped the project directory.", 403);
  }
  return target;
}

async function exists(target) {
  try { await fs.access(target); return true; } catch { return false; }
}

export async function listProjectFiles(projectDir) {
  const root = path.resolve(projectDir);
  if (!(await exists(root))) return { exists: false, files: [] };
  const files = [];
  let total = 0;
  let truncated = false;

  async function walk(current, prefix) {
    if (files.length >= MAX_ENTRIES || truncated) return;
    let entries;
    try { entries = await fs.readdir(current, { withFileTypes: true }); }
    catch { return; }
    entries.sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1));
    for (const entry of entries) {
      if (files.length >= MAX_ENTRIES) { truncated = true; return; }
      if (PROTECTED_SEGMENTS.has(entry.name) || entry.name === ".env" || entry.name.startsWith(".env.")) continue;
      const absolute = path.join(current, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        files.push({ path: relative, type: "directory" });
        await walk(absolute, relative);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        try {
          const stat = await fs.stat(absolute);
          if (stat.size > MAX_FILE_BYTES || total + stat.size > MAX_PROJECT_BYTES) continue;
          total += stat.size;
          files.push({ path: relative, type: "file", size: stat.size });
        } catch { /* unreadable */ }
      }
    }
  }
  await walk(root, "");
  return { exists: true, files, truncated };
}

export async function readProjectFile(projectDir, relativePath) {
  const rel = safeProjectPath(relativePath);
  const target = resolveInside(projectDir, rel);
  const stat = await fs.stat(target).catch(() => null);
  if (!stat || !stat.isFile()) throw httpError("File not found.", 404);
  if (stat.size > MAX_FILE_BYTES) throw httpError("File is too large to edit in the browser.", 413);
  const content = await fs.readFile(target, "utf8").catch(() => null);
  if (content === null) throw httpError("File could not be read (binary or unreadable).", 415);
  return { path: rel, content, size: stat.size };
}

export async function writeProjectFile(projectDir, relativePath, content) {
  if (typeof content !== "string") throw httpError("File content must be a string.");
  if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES) {
    throw httpError("File exceeds the 500 KB editor limit.", 413);
  }
  const rel = safeProjectPath(relativePath);
  const target = resolveInside(projectDir, rel);
  if (await exists(target)) {
    const stat = await fs.stat(target);
    if (stat.isDirectory()) throw httpError("A folder already exists at this path.", 409);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, "utf8");
  return { path: rel, size: Buffer.byteLength(content, "utf8") };
}

export async function createProjectFolder(projectDir, relativePath) {
  const rel = safeProjectPath(relativePath);
  const target = resolveInside(projectDir, rel);
  if (await exists(target)) throw httpError("A file or folder already exists at this path.", 409);
  await fs.mkdir(target, { recursive: true });
  return { path: rel };
}

export async function renameProjectPath(projectDir, from, to) {
  const fromRel = safeProjectPath(from);
  const toRel = safeProjectPath(to);
  if (fromRel === toRel) throw httpError("Source and destination are identical.");
  const source = resolveInside(projectDir, fromRel);
  const dest = resolveInside(projectDir, toRel);
  if (!(await exists(source))) throw httpError("Source path not found.", 404);
  if (await exists(dest)) throw httpError("Destination already exists.", 409);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.rename(source, dest);
  return { from: fromRel, to: toRel };
}

export async function deleteProjectPath(projectDir, relativePath) {
  const rel = safeProjectPath(relativePath);
  const target = resolveInside(projectDir, rel);
  if (!(await exists(target))) throw httpError("Path not found.", 404);
  const stat = await fs.stat(target);
  if (stat.isDirectory()) {
    await fs.rm(target, { recursive: true, force: true });
  } else {
    await fs.unlink(target);
  }
  return { path: rel, type: stat.isDirectory() ? "directory" : "file" };
}
