import { useEffect, useMemo, useRef, useState } from "react";
import CodeEditor from "./components/CodeEditor";
import FileExplorer, { TreeEntry } from "./components/FileExplorer";
import TerminalPanel from "./components/TerminalPanel";
import {
  Activity, ArrowDownToLine, ArrowRight, Bot, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Code2, Command, Copy, ExternalLink, FileCode2, FileText, Folder, FolderPlus, Gauge,
  Github, Layers3, Menu, MessageSquare, MoreHorizontal, PanelLeftClose, Play, Plus,
  Rocket, Search, Send, Settings2, ShieldCheck, Sparkles, Square, Terminal, WandSparkles, X,
  Zap, BookOpen, Download, Eye, AlertTriangle, CheckCircle2, Clock3, RefreshCw
} from "lucide-react";

type ProjectFile = { path: string; content: string };
type Message = { role: "assistant" | "user"; text: string; time: string };
type Project = { id: string; name: string; files: ProjectFile[]; updatedAt: string; folders?: string[] };
const starterFiles: ProjectFile[] = [
  { path:"README.md", content:"# Your first SECONDS project\n\nDescribe an idea to start building. SECONDS AI will create the initial files here." },
  { path:"src/App.jsx", content:"export default function App() {\n  return <main style={{fontFamily:'system-ui',padding:40}}><h1>Your idea starts here.</h1><p>Ask SECONDS AI to build your application.</p></main>;\n}" }
];
const starterProject: Project = { id:"starter", name:"Untitled project", files:starterFiles, updatedAt:"Just now" };
const now = () => new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
const readProjects = (): Project[] => { try { return JSON.parse(localStorage.getItem("seconds-projects") || "[]"); } catch { return []; } };

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => readProjects().length ? readProjects() : [starterProject]);
  const [activeId, setActiveId] = useState(() => readProjects()[0]?.id || "starter");
  const [messages, setMessages] = useState<Message[]>([{ role:"assistant", text:"Welcome to SECONDS. Describe what you want to build — I’ll turn the idea into a working project structure, one step at a time.", time:now() }]);
  const [prompt, setPrompt] = useState("");
  const [activeFile, setActiveFile] = useState("src/App.jsx");
  const [tab, setTab] = useState<"code"|"preview"|"terminal">("code");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [panel, setPanel] = useState<"none"|"docs"|"inspect">("none");
  const [docs, setDocs] = useState<Record<string,string> | null>(null);
  const [inspection, setInspection] = useState<any>(null);
  const [health, setHealth] = useState<{ok:boolean;aiConfigured:boolean;agentConfigured?:boolean;openHandsReady?:boolean;ready?:boolean} | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [openFiles, setOpenFiles] = useState<string[]>([]);
  const [dirtyFiles, setDirtyFiles] = useState<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<"idle"|"saving"|"saved"|"error">("idle");
  const [saveError, setSaveError] = useState("");
  const [diskSync, setDiskSync] = useState(false);
  const [fileEntries, setFileEntries] = useState<TreeEntry[]>([]);
  const [fontSize, setFontSize] = useState(13);
  const [preview, setPreview] = useState<{status:"idle"|"starting"|"running"|"stopped"|"error";phase?:string|null;previewUrl?:string|null;port?:number|null;framework?:string|null;startupError?:string|null}>({status:"idle"});
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewLogs, setPreviewLogs] = useState<{stream:string;text:string;at:string}[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const saveTimers = useRef<Record<string, number>>({});
  const saveSeq = useRef<Record<string, number>>({});
  const stateRef = useRef({ projects: [] as Project[], activeId: "", diskSync: false });
  const activeProject = projects.find(p => p.id === activeId) || projects[0];
  const currentFile = activeProject?.files.find(f => f.path === activeFile) || activeProject?.files[0];
  const fileTree = activeProject?.files || [];
  const treeEntries = useMemo<TreeEntry[]>(() => {
    if (diskSync) return fileEntries;
    const entries: TreeEntry[] = fileTree.map(f => ({ path: f.path, type: "file" as const }));
    for (const dir of activeProject?.folders || []) entries.push({ path: dir, type: "directory" as const });
    return entries;
  }, [diskSync, fileEntries, fileTree, activeProject?.folders]);
  const pkgScripts = useMemo<string[]>(() => {
    const pkg = fileTree.find(f => f.path === "package.json");
    if (!pkg) return [];
    try { return Object.keys(JSON.parse(pkg.content).scripts || {}); } catch { return []; }
  }, [fileTree]);

  useEffect(() => { localStorage.setItem("seconds-projects", JSON.stringify(projects)); }, [projects]);
  useEffect(() => { fetch("/api/health").then(r=>r.json()).then(setHealth).catch(()=>setHealth({ok:false,aiConfigured:false})); }, []);
  useEffect(() => {
    fetch("/api/projects").then(r=>r.ok?r.json():{projects:[]}).then(d=>{
      const list = (d.projects||[]) as {id:string;name:string}[];
      setProjects(prev=>{
        const existing = new Set(prev.map(p=>p.id));
        const additions = list.filter(p=>!existing.has(p.id)).map(p=>({id:p.id,name:p.name,files:[] as ProjectFile[],updatedAt:"",folders:[] as string[]}));
        return additions.length?[...prev,...additions]:prev;
      });
    }).catch(()=>{});
  }, []);
  useEffect(() => { if (currentFile && !fileTree.some(f=>f.path===activeFile)) setActiveFile(currentFile.path); }, [activeFile, currentFile, fileTree]);
  useEffect(() => { setPreview({status:"idle"}); setPreviewLogs([]); setShowLogs(false); }, [activeId]);
  useEffect(() => {
    if(preview.status!=="starting" && !previewBusy) return;
    const t=window.setInterval(async()=>{ const d=await fetchPreviewStatus(); if(d && d.status!=="starting"){ window.clearInterval(t); if(d.status==="error") loadPreviewLogs(); } },2000);
    return ()=>window.clearInterval(t);
  },[preview.status,previewBusy,activeId]);

  stateRef.current = { projects, activeId, diskSync };

  const hydrateProject = async (id:string, preserveView=false) => {
    setDiskSync(false); setSaveState("idle"); setSaveError("");
    if(!preserveView){ setOpenFiles([]); setDirtyFiles(new Set()); setFileEntries([]); }
    try {
      const r = await fetch(`/api/projects/${id}/files`);
      if(!r.ok) return;
      const data = await r.json();
      if(!data.exists) return;
      setDiskSync(true);
      setFileEntries(data.files||[]);
      const fileList = (data.files||[]).filter((f:any)=>f.type==="file").slice(0,120);
      const contents = await Promise.all(fileList.map(async (f:any)=>{
        try{
          const fr = await fetch(`/api/projects/${id}/file?path=${encodeURIComponent(f.path)}`);
          if(!fr.ok) return null;
          const d = await fr.json();
          return { path:f.path, content:d.content };
        }catch{ return null; }
      }));
      const valid = contents.filter(Boolean) as {path:string;content:string}[];
      setProjects(prev=>prev.map(p=>p.id===id?{...p,files:valid,updatedAt:p.updatedAt}:p));
      if(!preserveView && valid[0]) setActiveFile(valid[0].path);
    } catch { /* backend unavailable — stay in local mode */ }
  };

  const refreshTree = async () => {
    try{
      const r = await fetch(`/api/projects/${activeId}/files`);
      const d = await r.json();
      if(d.exists){ setDiskSync(true); setFileEntries(d.files||[]); }
    }catch{ /* ignore */ }
  };

  useEffect(() => { void hydrateProject(activeId); }, [activeId]);

  useEffect(() => {
    const handler = (e:BeforeUnloadEvent) => { if(dirtyFiles.size>0){ e.preventDefault(); e.returnValue=""; } };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyFiles.size]);

  const updateProject = (updater: (p:Project)=>Project) => setProjects(prev=>prev.map(p=>p.id===activeId?updater(p):p));
  const addMessage = (role:Message["role"], text:string) => setMessages(prev=>[...prev,{role,text,time:now()}]);
  const addProject = () => {
    const p:Project={id:crypto.randomUUID(),name:"Untitled project",files:[...starterFiles],updatedAt:"Just now"};
    setProjects(prev=>[p,...prev]); setActiveId(p.id); setMessages([{role:"assistant",text:"New workspace ready. What should we build?",time:now()}]); setActiveFile("src/App.jsx");
  };
  const sendPrompt = async (override?:string, mode:"build"|"explain"|"fix"="build") => {
    const value=(override ?? prompt).trim(); if(!value || busy) return;
    if(!activeProject.files.length){ addMessage("assistant","This project's files are still loading from the workspace — try again in a moment."); return; }
    setPrompt(""); addMessage("user",value); setBusy(true); setTab("code");
    try {
      const response=await fetch("/api/agent/run",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:activeProject.id,prompt:value,mode,files:activeProject.files})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "Agent task failed.");
      updateProject(p=>({...p,files:data.files || p.files,name:p.name==="Untitled project"?(value.length>32?value.slice(0,32)+"…":value):p.name,updatedAt:"Just now"}));
      if(data.files?.[0]) setActiveFile(data.files[0].path);
      addMessage("assistant",`${data.message || "Your changes are ready."}\n\nSECONDS completed the task and returned ${data.changedFileCount ?? data.files?.length ?? 0} project file(s). Review the changes and run your project checks before delivery.`);
      setNotice("Agent task completed");
      void refreshTree();
    } catch(e:any) { console.error("SECONDS agent task failed", e); addMessage("assistant","I couldn’t complete that task. Check the local agent service and server-side AI setup, then try again. The server terminal contains diagnostic details."); }
    finally { setBusy(false); }
  };
  const applyPreviewStatus = (d:any) => { if(!d) return; setPreview({status:d.status||"idle",phase:d.phase??null,previewUrl:d.previewUrl??null,port:d.port??null,framework:d.framework??null,startupError:d.startupError??null}); };
  const fetchPreviewStatus = async () => { try { const r=await fetch(`/api/preview/status/${activeProject.id}`); const d=await r.json(); applyPreviewStatus(d); return d; } catch { return null; } };
  const loadPreviewLogs = async () => { try { const r=await fetch(`/api/preview/logs/${activeProject.id}`); const d=await r.json(); setPreviewLogs(d.logs||[]); } catch { /* logs are best-effort */ } };
  const startLivePreview = async () => {
    if(previewBusy) return;
    setPreviewBusy(true);
    setPreview(p=>({...p,status:"starting",phase:"starting",startupError:null}));
    try {
      const r=await fetch("/api/preview/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:activeProject.id,files:activeProject.files})});
      const d=await r.json();
      applyPreviewStatus(d);
      if(d.status==="error") await loadPreviewLogs();
    } catch(e:any) { setPreview({status:"error",startupError:e.message||"Preview request failed."}); }
    finally { setPreviewBusy(false); }
  };
  const stopLivePreview = async () => {
    try { await fetch("/api/preview/stop",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId:activeProject.id})}); } catch { /* ignore */ }
    setPreview(p=>({...p,status:"stopped",phase:null}));
  };
  const sendPreviewErrorToAI = () => {
    const err=preview.startupError||"Unknown preview startup error";
    const logText=previewLogs.slice(-40).map(l=>l.text).join("").slice(-4000);
    sendPrompt(`The live preview for this project failed to start.\n\nFramework: ${preview.framework||"unknown"}\nPort: ${preview.port??"n/a"}\nError: ${err}\n\nRecent dev server logs:\n${logText||"(no logs captured)"}\n\nPlease fix the project so its development server starts correctly.`, "fix");
  };
  const handleFileChange = (path:string, value:string) => {
    updateProject(p=>({...p,files:p.files.map(f=>f.path===path?{...f,content:value}:f)}));
    setDirtyFiles(prev=>new Set(prev).add(path));
    setSaveState("idle");
    const t = saveTimers.current[path];
    if(t) window.clearTimeout(t);
    saveTimers.current[path] = window.setTimeout(()=>{ void saveProjectFile(path); }, 1500);
  };
  const saveProjectFile = async (path:string) => {
    const { projects:ps, activeId:aid, diskSync:sync } = stateRef.current;
    const project = ps.find(p=>p.id===aid);
    const file = project?.files.find(f=>f.path===path);
    if(!project || !file) return;
    saveSeq.current[path] = (saveSeq.current[path]||0)+1;
    if(!sync){
      setDirtyFiles(prev=>{ const n=new Set(prev); n.delete(path); return n; });
      setSaveState("saved"); setSaveError("");
      return;
    }
    setSaveState("saving");
    try {
      const r = await fetch(`/api/projects/${aid}/file`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({path,content:file.content})});
      const d = await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(d.error||"Save failed");
      const latest = stateRef.current.projects.find(p=>p.id===aid)?.files.find(f=>f.path===path)?.content;
      if(latest===file.content) setDirtyFiles(prev=>{ const n=new Set(prev); n.delete(path); return n; });
      setSaveState("saved"); setSaveError("");
    } catch(e:any){ setSaveState("error"); setSaveError(e.message||"Save failed"); }
  };
  const saveActiveFile = () => { if(!currentFile) return; const p=currentFile.path; if(saveTimers.current[p]){ window.clearTimeout(saveTimers.current[p]); } void saveProjectFile(p); };
  const openProjectFile = (path:string) => { setActiveFile(path); setOpenFiles(prev=>prev.includes(path)?prev:[...prev,path]); };
  const closeTab = (path:string) => {
    setOpenFiles(prev=>prev.filter(p=>p!==path));
    if(activeFile===path){
      const remaining = openFiles.filter(p=>p!==path);
      const next = remaining[remaining.length-1] || fileTree.find(f=>f.path!==path)?.path;
      if(next) setActiveFile(next);
    }
  };
  const validateNewPath = (raw:string):string|null => {
    const p = raw.replace(/\\/g,"/").replace(/^\/+/,"").replace(/^\.\//,"");
    if(!p || p.length>300) return null;
    if(p.split("/").some(s=>!s||s===".."||s===".")) return null;
    if(p===".env"||p.startsWith(".env.")||p.split("/").some(s=>["node_modules",".git"].includes(s))) return null;
    return p;
  };
  const createProjectFile = async () => {
    const name = window.prompt("New file path (e.g. src/utils/helper.js)");
    if(!name) return;
    const path = validateNewPath(name);
    if(!path) return setNotice("Use a safe relative file path.");
    if(fileTree.some(f=>f.path===path)) return setNotice("A file already exists at that path.");
    updateProject(p=>({...p,files:[...p.files,{path,content:""}]}));
    openProjectFile(path);
    if(diskSync){
      try{ await fetch(`/api/projects/${activeId}/file`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({path,content:""})}); await refreshTree(); }
      catch(e:any){ setNotice(e.message); }
    }
  };
  const createProjectFolder = async () => {
    const name = window.prompt("New folder path (e.g. src/components)");
    if(!name) return;
    const path = validateNewPath(name);
    if(!path) return setNotice("Use a safe relative folder path.");
    if((activeProject?.folders||[]).includes(path) || fileTree.some(f=>f.path===path||f.path.startsWith(path+"/"))) return setNotice("That folder already exists.");
    updateProject(p=>({...p,folders:[...(p.folders||[]),path]}));
    if(diskSync){
      try{ const r=await fetch(`/api/projects/${activeId}/folder`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path})}); const d=await r.json(); if(!r.ok) throw new Error(d.error); await refreshTree(); }
      catch(e:any){ setNotice(e.message); }
    }
  };
  const renameProjectPath = async (from:string, isDir:boolean) => {
    const raw = window.prompt(`Rename ${isDir?"folder":"file"} to`, from);
    if(!raw) return;
    const to = validateNewPath(raw);
    if(!to || to===from) return;
    if(diskSync){
      try{ const r=await fetch(`/api/projects/${activeId}/rename`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({from,to})}); const d=await r.json(); if(!r.ok) throw new Error(d.error||"Rename failed"); }
      catch(e:any){ return setNotice(e.message); }
    }
    const mapPath = (fp:string) => fp===from||fp.startsWith(from+"/") ? to+fp.slice(from.length) : fp;
    updateProject(p=>({...p,files:p.files.map(f=>({...f,path:mapPath(f.path)})),folders:(p.folders||[]).map(mapPath)}));
    setOpenFiles(prev=>prev.map(mapPath));
    if(activeFile) setActiveFile(mapPath(activeFile));
    if(diskSync) await refreshTree();
  };
  const deleteProjectPath = async (path:string, isDir:boolean) => {
    if(!window.confirm(`Delete ${isDir?"folder":"file"} "${path}"? This cannot be undone.`)) return;
    if(diskSync){
      try{ const r=await fetch(`/api/projects/${activeId}/path?path=${encodeURIComponent(path)}`,{method:"DELETE"}); const d=await r.json(); if(!r.ok) throw new Error(d.error||"Delete failed"); }
      catch(e:any){ return setNotice(e.message); }
    }
    updateProject(p=>({...p,files:p.files.filter(f=>f.path!==path&&!f.path.startsWith(path+"/")),folders:(p.folders||[]).filter(d=>d!==path&&!d.startsWith(path+"/"))}));
    setOpenFiles(prev=>prev.filter(f=>f!==path&&!f.startsWith(path+"/")));
    if(activeFile===path||activeFile?.startsWith(path+"/")){
      const remaining = fileTree.filter(f=>f.path!==path&&!f.path.startsWith(path+"/"));
      setActiveFile(remaining[0]?.path||"");
    }
    if(diskSync) await refreshTree();
  };
  const fixTerminalWithAI = (command:string, output:string) => {
    sendPrompt(`A terminal command failed in this project.\n\nCommand: ${command}\n\nOutput:\n${output.slice(-5000)}\n\nPlease diagnose the error and fix the project files so the command succeeds.`, "fix");
  };
  const addFile = () => { void createProjectFile(); };
  const runInspector = async () => { setBusy(true); try { const r=await fetch("/api/inspect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({files:activeProject.files})}); const d=await r.json(); if(!r.ok) throw new Error(d.error); setInspection(d); setPanel("inspect"); } catch(e:any){setNotice(e.message);} finally{setBusy(false);} };
  const generatePack = async () => { setBusy(true); try { const r=await fetch("/api/project-pack",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({files:activeProject.files})}); const d=await r.json(); if(!r.ok) throw new Error(d.error); setDocs(d.docs); setPanel("docs"); } catch(e:any){setNotice(e.message);} finally{setBusy(false);} };
  const downloadProject = async () => { try { const r=await fetch("/api/export",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({files:activeProject.files})}); if(!r.ok) throw new Error("Export failed"); const blob=await r.blob(); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="seconds-project.zip"; a.click(); URL.revokeObjectURL(url); } catch(e:any){setNotice(e.message);} };
  const templates=[["SaaS dashboard","A responsive SaaS dashboard with sidebar, analytics cards, charts and settings."],["Student project","A polished academic project portal with project overview, modules, documentation and viva preparation."],["Business website","A premium small-business website with hero, services, testimonials section placeholder and contact form."],["Inventory manager","An inventory management app with product table, stock status, search and add-item workflow."]];
  const nav = (label:string, icon:React.ReactNode, action:()=>void, active=false) => <button className={`nav-item ${active?"active":""}`} onClick={action}>{icon}<span>{label}</span></button>;

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand-wrap">
        <button className="icon-btn mobile-only" onClick={()=>setMobileMenu(!mobileMenu)}><Menu size={18}/></button>
        <div className="brand-mark"><span className="brand-symbol">S</span><span>SECONDS</span></div>
        <span className="top-divider"/>
        <span className="workspace-name">{activeProject?.name || "Workspace"}</span><ChevronDown size={14} className="muted"/>
      </div>
      <div className="top-actions">
        <div className={`connection ${health?.ready?"connected":"disconnected"}`}><span className="status-dot"/>{health?.ready?"AGENT READY":health?.openHandsReady?"AI SETUP NEEDED":"AGENT OFFLINE"}</div>
        <button className="top-link" onClick={()=>setPanel("docs")}><BookOpen size={15}/> Project pack</button>
        <button className="top-link" onClick={downloadProject}><Download size={15}/> Export</button>
        <button className="avatar">P</button>
      </div>
    </header>
    <div className="workspace">
      <aside className={`sidebar ${sidebarOpen?"":"collapsed"} ${mobileMenu?"mobile-open":""}`}>
        <div className="sidebar-top">
          <button className="new-project" onClick={addProject}><Plus size={16}/> New project <span>⌘ K</span></button>
          <div className="side-label">WORKSPACE</div>
          {nav("Projects",<Layers3 size={16}/>,()=>setPanel("none"),panel==="none")}
          {nav("Templates",<Command size={16}/>,()=>setShowTemplates(true))}
          {nav("Project pack",<FileText size={16}/>,generatePack)}
          {nav("Quality inspector",<ShieldCheck size={16}/>,runInspector)}
          <div className="side-label project-label">RECENT PROJECTS <button onClick={addProject}><Plus size={13}/></button></div>
          <div className="project-list">{projects.map(p=><button key={p.id} className={`project-row ${p.id===activeId?"selected":""}`} onClick={()=>{setActiveId(p.id);setPanel("none");}}><Folder size={15}/><span>{p.name}</span><MoreHorizontal size={14}/></button>)}</div>
        </div>
        <div className="sidebar-bottom">
          <div className="plan-card"><div className="plan-icon"><Zap size={15}/></div><div><b>Free workspace</b><small>Authentication & billing later</small></div></div>
          {nav("Settings",<Settings2 size={16}/>,()=>setNotice("Settings will be enabled in a later phase."))}
          {nav("Help & feedback",<CircleHelp size={16}/>,()=>setNotice("Help centre coming soon."))}
          <div className="profile-row"><div className="avatar small">P</div><div><b>Personal workspace</b><small>Local session · no account</small></div><MoreHorizontal size={16}/></div>
        </div>
      </aside>
      <main className="main-workspace">
        {panel!=="none" ? <section className="feature-view">
          <div className="feature-head"><div><div className="eyebrow">SECONDS INTELLIGENCE</div><h1>{panel==="docs"?"Build-to-Submission":"Project Quality Inspector"}</h1><p>{panel==="docs"?"Turn your actual source code into a complete, editable project handover pack.":"Find implementation gaps with transparent, explainable static checks."}</p></div><button className="icon-btn" onClick={()=>setPanel("none")}><X size={18}/></button></div>
          {panel==="docs" ? <div className="feature-content">{!docs?<div className="empty-feature"><div className="feature-icon"><FileText size={26}/></div><h2>Generate your complete project pack</h2><p>SECONDS AI will inspect the files in this workspace and draft documentation grounded in the source it can see.</p><button className="primary-btn" disabled={busy} onClick={generatePack}><WandSparkles size={16}/>{busy?"Analyzing project…":"Generate complete project pack"}</button></div>:<><div className="docs-grid">{Object.entries(docs).filter(([k])=>k!=="architectureMermaid").map(([k,v])=><article className="doc-card" key={k}><div className="doc-title"><FileText size={15}/>{k.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</div><pre>{String(v)}</pre><button className="text-btn" onClick={()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([String(v)],{type:"text/markdown"}));a.download=`${k}.md`;a.click();}}>Download section <ArrowDownToLine size={13}/></button></article>)}</div><button className="primary-btn" style={{marginTop:18}} onClick={async()=>{try{const r=await fetch("/api/project-pack/export",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({files:activeProject.files,docs})});if(!r.ok)throw new Error("Project pack export failed");const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="SECONDS-Project-Pack.zip";a.click();URL.revokeObjectURL(url);}catch(e:any){setNotice(e.message);}}}><Download size={15}/>Download complete project pack</button></>}</div>
          : <div className="feature-content">{!inspection?<div className="empty-feature"><div className="feature-icon"><ShieldCheck size={26}/></div><h2>Know what needs attention</h2><p>Run a lightweight static review for common issues in your project files. This is not a security certification.</p><button className="primary-btn" disabled={busy} onClick={runInspector}><Activity size={16}/>{busy?"Inspecting…":"Run quality inspection"}</button></div>:<><div className="score-row"><div className="score-ring"><strong>{inspection.score}</strong><span>/100</span></div><div><h2>Project quality score</h2><p>{inspection.checkedFiles} files checked · heuristic score, not a production-readiness guarantee.</p></div><button className="secondary-btn" onClick={runInspector}>Run again</button></div><p className="methodology">{inspection.methodology}</p><div className="findings">{inspection.findings.length?inspection.findings.map((f:any,i:number)=><div className="finding" key={i}><AlertTriangle size={17}/><div><b>{f.title}</b><small>{f.file} · {f.detail}</small><p>Suggested fix: {f.fix}</p></div><span className={`severity ${f.severity}`}>{f.severity}</span></div>):<div className="no-findings"><CheckCircle2 size={20}/> No heuristic findings in the scanned files. This does not prove the project is secure.</div>}</div></>}</div>}
        </section> : <div className="builder-layout">
          <section className="chat-pane">
            <div className="pane-header"><div><span className="live-indicator"/> <b>SECONDS AI</b><span className="subtle-tag">AUTONOMOUS BUILD</span></div><button className="icon-btn"><MoreHorizontal size={17}/></button></div>
            <div className="chat-scroll">
              <div className="chat-intro"><div className="intro-symbol"><Sparkles size={19}/></div><h1>Make it real.</h1><p>From a rough idea to a working codebase.<br/>Tell SECONDS what you want to create.</p></div>
              {messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==="assistant"?<span className="mini-s">S</span>:"P"}</div><div className="message-body"><div className="message-meta">{m.role==="assistant"?"SECONDS AI":"You"} <span>{m.time}</span></div><p>{m.text}</p></div></div>)}
              {busy&&<div className="message assistant"><div className="message-avatar"><span className="mini-s">S</span></div><div className="message-body"><div className="message-meta">SECONDS AI <span>working</span></div><div className="thinking"><i/><i/><i/><span>Planning · editing · checking your project</span></div></div></div>}
              {messages.length===1&&!busy&&<div className="suggestions"><div className="suggestion-label">START WITH AN IDEA</div>{["Build a modern task management app with projects and priorities","Create a student portfolio with projects and contact form","Build an inventory dashboard for a small business"].map(s=><button key={s} onClick={()=>sendPrompt(s)}><Sparkles size={14}/>{s}<ArrowRight size={14}/></button>)}</div>}
            </div>
            <div className="composer-wrap">
              <div className="composer">
                <textarea ref={promptRef} value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendPrompt();}}} placeholder="Describe what you want to build…" rows={3}/>
                <div className="composer-bottom"><div className="composer-tools"><button title="Add file" onClick={addFile}><Plus size={15}/></button><span>Be specific for better results</span></div><button className="send-btn" disabled={!prompt.trim()||busy} onClick={()=>sendPrompt()}><Send size={15}/></button></div>
              </div>
              <div className="composer-foot"><span><kbd>↵</kbd> to send · <kbd>shift + ↵</kbd> for new line</span><span>AI can make mistakes. Review generated code.</span></div>
            </div>
          </section>
          <section className="editor-pane">
            <div className="editor-toolbar"><div className="editor-tabs"><button className={tab==="code"?"selected":""} onClick={()=>setTab("code")}><Code2 size={15}/> Code</button><button className={tab==="preview"?"selected":""} onClick={()=>setTab("preview")}><Eye size={15}/> Preview</button><button className={tab==="terminal"?"selected":""} onClick={()=>setTab("terminal")}><Terminal size={15}/> Terminal</button></div><div className="editor-actions"><span className="save-status"><Check size={12}/> {dirtyFiles.size>0?`${dirtyFiles.size} unsaved`:saveState==="saving"?"Saving…":saveState==="error"?"Save failed":"Saved"}</span><button className="icon-btn" onClick={downloadProject} title="Export source"><Download size={15}/></button></div></div>
            {tab==="code"?<div className="code-layout"><FileExplorer entries={treeEntries} extraDirs={activeProject?.folders||[]} activePath={currentFile?.path||null} openPaths={openFiles} onOpenFile={openProjectFile} onCreateFile={createProjectFile} onCreateFolder={createProjectFolder} onRename={renameProjectPath} onDelete={deleteProjectPath} onRefresh={refreshTree}/><div className="code-editor"><div className="editor-tabbar">{openFiles.map(p=><button key={p} className={`editor-tab ${activeFile===p?"active":""} ${dirtyFiles.has(p)?"dirty":""}`} onClick={()=>setActiveFile(p)}><FileCode2 size={13}/><span>{p.split("/").pop()}</span>{dirtyFiles.has(p)&&<i className="dirty-dot"/>}<span className="tab-close" onClick={e=>{e.stopPropagation();closeTab(p);}}><X size={11}/></span></button>)}<div className="editor-tabbar-right"><span className={`save-state ${saveState}`} title={saveError||undefined}>{dirtyFiles.size>0&&saveState==="idle"?"Unsaved changes":saveState==="saving"?"Saving…":saveState==="saved"?"Saved":saveState==="error"?"Save failed":"Saved"}</span><button className="icon-btn tiny" title="Save (⌘S)" onClick={saveActiveFile}><Check size={13}/></button><button className="icon-btn tiny" title="Decrease font size" onClick={()=>setFontSize(s=>Math.max(10,s-1))}>A−</button><button className="icon-btn tiny" title="Increase font size" onClick={()=>setFontSize(s=>Math.min(20,s+1))}>A+</button></div></div>{currentFile?<CodeEditor path={currentFile.path} content={currentFile.content} fontSize={fontSize} onChange={handleFileChange} onSave={(p)=>{if(saveTimers.current[p]){window.clearTimeout(saveTimers.current[p]);}void saveProjectFile(p);}}/>:<div className="editor-empty">Select a file from the explorer, or ask SECONDS AI to generate a project.</div>}</div></div>:tab==="preview"?<div className="preview-area"><div className="preview-toolbar"><div className="preview-status-group"><span className={`preview-state ${preview.status==="running"?"running":preview.status==="error"?"error":preview.status==="starting"?"starting":""}`}><span className="status-dot"/>{previewBusy||preview.status==="starting"?"Starting":preview.status==="running"?"Running":preview.status==="error"?"Error":"Stopped"}</span>{preview.framework&&<span className="preview-framework">{preview.framework}</span>}{preview.previewUrl&&preview.status==="running"&&<span className="preview-url" title={preview.previewUrl}>{preview.previewUrl}</span>}</div><div className="preview-actions"><button className="secondary-btn compact" disabled={previewBusy||preview.status==="starting"||preview.status==="running"} onClick={startLivePreview}><Play size={14}/>{preview.status==="error"?"Retry preview":"Start preview"}</button><button className="icon-btn" title="Refresh preview" disabled={preview.status!=="running"} onClick={()=>{setPreviewNonce(n=>n+1);fetchPreviewStatus();}}><RefreshCw size={15}/></button><button className="icon-btn" title="Open in new tab" disabled={preview.status!=="running"||!preview.previewUrl} onClick={()=>preview.previewUrl&&window.open(preview.previewUrl,"_blank","noopener")}><ExternalLink size={15}/></button><button className="secondary-btn compact" disabled={preview.status!=="running"&&preview.status!=="starting"&&!previewBusy} onClick={stopLivePreview}><Square size={12}/> Stop</button><button className="icon-btn" title="Toggle dev server logs" onClick={()=>{const next=!showLogs;setShowLogs(next);if(next)loadPreviewLogs();}}><Terminal size={15}/></button></div></div>{previewBusy||preview.status==="starting"?<div className="preview-placeholder"><div className="preview-spinner"/><h3>{preview.phase==="installing"?"Preparing your application…":"Starting your development server…"}</h3><p>Installing dependencies and waiting for the dev server to respond. This can take a minute for a new project.</p></div>:preview.status==="running"&&preview.previewUrl?<iframe key={`${preview.previewUrl}-${previewNonce}`} title="SECONDS live preview" src={preview.previewUrl} className="preview-frame"/>:preview.status==="error"?<div className="preview-placeholder error"><AlertTriangle size={26}/><h3>Preview failed to start</h3><p>{preview.startupError||"The development server could not be started."}</p><div className="preview-error-actions"><button className="secondary-btn compact" onClick={()=>{navigator.clipboard?.writeText(`${preview.startupError||""}\n\n${previewLogs.map(l=>l.text).join("").slice(-3000)}`);setNotice("Error copied to clipboard");}}>Copy error</button><button className="primary-btn compact" onClick={sendPreviewErrorToAI}><WandSparkles size={14}/> Send to SECONDS AI</button><button className="secondary-btn compact" onClick={startLivePreview}><Play size={14}/> Retry</button></div></div>:<div className="preview-placeholder"><Eye size={26}/><h3>Your application preview will appear here.</h3><p>{fileTree.some(f=>f.path==="package.json")?"Start the preview to run your generated project in a local development server.":"This project does not have a package.json yet — ask SECONDS AI to generate a runnable application first."}</p><button className="primary-btn" disabled={previewBusy} onClick={startLivePreview}><Play size={15}/> Start preview</button></div>}{showLogs&&previewLogs.length>0&&<div className="preview-logs"><div className="preview-logs-head">DEV SERVER LOGS<button className="text-btn" onClick={loadPreviewLogs}>Refresh</button></div><pre>{previewLogs.map(l=>l.text).join("").slice(-12000)}</pre></div>}</div>:<div className="terminal-area terminal-live"><TerminalPanel projectId={activeProject.id} scripts={pkgScripts} onFixWithAI={fixTerminalWithAI}/></div>}
            <div className="bottom-status"><span><span className="status-dot"/> Workspace ready</span><span>UTF-8</span><span>SECONDS AI</span></div>
          </section>
        </div>}
      </main>
    </div>
    {showTemplates&&<div className="modal-backdrop" onClick={()=>setShowTemplates(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">QUICK START</div><h2>Start with a template</h2></div><button className="icon-btn" onClick={()=>setShowTemplates(false)}><X size={18}/></button></div><div className="template-grid">{templates.map(([name,desc])=><button className="template-card" key={name} onClick={()=>{setShowTemplates(false);sendPrompt(desc);}}><div className="template-icon"><Layers3 size={18}/></div><b>{name}</b><p>{desc}</p><span>Use template <ArrowRight size={13}/></span></button>)}</div></div></div>}
    {notice&&<div className="toast"><CheckCircle2 size={15}/>{notice}<button onClick={()=>setNotice("")}><X size={14}/></button></div>}
  </div>;
}