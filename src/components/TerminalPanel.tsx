import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Eraser, Play, Square, WandSparkles } from "lucide-react";

type LogEntry = { stream: string; text: string; at: string };
type Status = {
  status: "idle" | "running" | "done" | "error" | "stopped";
  command: string | null;
  exitCode: number | null;
  durationMs: number | null;
  logs: LogEntry[];
};

const IDLE: Status = { status: "idle", command: null, exitCode: null, durationMs: null, logs: [] };

type Props = {
  projectId: string;
  scripts: string[];
  onFixWithAI: (command: string, output: string) => void;
};

export default function TerminalPanel({ projectId, scripts, onFixWithAI }: Props) {
  const [status, setStatus] = useState<Status>(IDLE);
  const [collapsed, setCollapsed] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);
  const outputRef = useRef<HTMLPreElement>(null);
  const pollRef = useRef<number | null>(null);

  const refresh = async () => {
    try {
      const r = await fetch(`/api/terminal/status/${projectId}`);
      const d = await r.json();
      setStatus({ status: d.status || "idle", command: d.command, exitCode: d.exitCode, durationMs: d.durationMs, logs: d.logs || [] });
      return d;
    } catch { return null; }
  };

  useEffect(() => {
    setStatus(IDLE);
    setStarting(null);
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
  }, [projectId]);

  useEffect(() => {
    const el = outputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [status.logs]);

  const run = async (command: string) => {
    if (starting || status.status === "running") return;
    setStarting(command);
    setStatus(prev => ({ ...prev, status: "running", command, logs: [...prev.logs, { stream: "system", text: `\n$ ${command}\n`, at: new Date().toISOString() }] }));
    // Fire the command; the server runs it to completion. Poll status for live output.
    fetch("/api/terminal/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, command })
    }).catch(() => {});
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      const d = await refresh();
      if (d && d.status !== "running") {
        if (pollRef.current) window.clearInterval(pollRef.current);
        pollRef.current = null;
        setStarting(null);
      }
    }, 1200);
  };

  const stop = async () => {
    await fetch("/api/terminal/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId })
    }).catch(() => {});
    setTimeout(refresh, 800);
  };

  const clear = () => setStatus(prev => ({ ...prev, logs: [] }));

  const statusLabel = status.status === "running" ? "RUNNING" : status.status === "done" ? "DONE" : status.status === "error" ? "FAILED" : status.status === "stopped" ? "STOPPED" : "IDLE";
  const outputText = status.logs.map(l => l.text).join("");
  const hasError = status.status === "error";

  const commands: { label: string; command: string }[] = [
    { label: "npm install", command: "install" },
    ...scripts.map(name => ({ label: `npm run ${name}`, command: `npm run ${name}` }))
  ];

  if (collapsed) {
    return (
      <div className="terminal-collapsed" onClick={() => setCollapsed(false)}>
        <TerminalIcon /> TERMINAL <span className={`term-state ${status.status}`}>{statusLabel}</span>
        <ChevronUp size={14} />
      </div>
    );
  }

  return (
    <div className="terminal-panel">
      <div className="terminal-head">
        <span className="term-title"><TerminalIcon /> TERMINAL <span className={`term-state ${status.status}`}>{statusLabel}</span></span>
        <span className="term-actions">
          {hasError && (
            <button className="term-btn accent" onClick={() => onFixWithAI(status.command || "unknown command", outputText.slice(-6000))}>
              <WandSparkles size={12} /> Fix with SECONDS AI
            </button>
          )}
          <button className="term-btn" title="Clear output" onClick={clear}><Eraser size={12} /></button>
          <button className="term-btn" title={collapsed ? "Expand" : "Collapse"} onClick={() => setCollapsed(true)}><ChevronDown size={13} /></button>
        </span>
      </div>
      <div className="term-command-bar">
        {commands.map(c => (
          <button
            key={c.command}
            className="term-cmd"
            disabled={starting !== null || status.status === "running"}
            onClick={() => run(c.command)}
            title={c.command}
          >
            <Play size={10} /> {c.label}
          </button>
        ))}
        {status.status === "running" && (
          <button className="term-cmd stop" onClick={stop}><Square size={10} /> Stop</button>
        )}
        {status.durationMs != null && status.status !== "running" && (
          <span className="term-meta">{(status.durationMs / 1000).toFixed(1)}s{status.exitCode != null ? ` · exit ${status.exitCode}` : ""}</span>
        )}
      </div>
      <pre ref={outputRef} className="term-output">{outputText || "// Terminal ready. Run a command above."}</pre>
    </div>
  );
}

function TerminalIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>;
}
