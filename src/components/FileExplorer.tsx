import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, FilePlus2, Folder, FolderPlus, Pencil, RefreshCw, Trash2 } from "lucide-react";

export type TreeEntry = { path: string; type: "file" | "directory"; size?: number };
type Node = { name: string; path: string; type: "file" | "directory"; children: Node[] };

function buildTree(entries: TreeEntry[], extraDirs: string[]): Node[] {
  const root: Node = { name: "", path: "", type: "directory", children: [] };
  const ensureDir = (dirPath: string): Node => {
    if (!dirPath) return root;
    const parts = dirPath.split("/");
    let current = root;
    let acc = "";
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      let next = current.children.find(n => n.type === "directory" && n.name === part);
      if (!next) {
        next = { name: part, path: acc, type: "directory", children: [] };
        current.children.push(next);
      }
      current = next;
    }
    return current;
  };
  for (const dir of extraDirs) ensureDir(dir);
  for (const entry of entries) {
    const parts = entry.path.split("/");
    const name = parts.pop() as string;
    const parent = ensureDir(parts.join("/"));
    if (!parent.children.some(n => n.path === entry.path)) {
      parent.children.push({ name, path: entry.path, type: entry.type, children: [] });
    }
  }
  const sort = (nodes: Node[]) => {
    nodes.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "directory" ? -1 : 1));
    nodes.forEach(n => sort(n.children));
  };
  sort(root.children);
  return root.children;
}

function flattenPaths(nodes: Node[]): string[] {
  const out: string[] = [];
  const walk = (list: Node[]) => list.forEach(n => { out.push(n.path); walk(n.children); });
  walk(nodes);
  return out;
}

type Props = {
  entries: TreeEntry[];
  extraDirs: string[];
  activePath: string | null;
  openPaths: string[];
  onOpenFile: (path: string) => void;
  onCreateFile: () => void;
  onCreateFolder: () => void;
  onRename: (path: string, isDir: boolean) => void;
  onDelete: (path: string, isDir: boolean) => void;
  onRefresh: () => void;
};

export default function FileExplorer({ entries, extraDirs, activePath, openPaths, onOpenFile, onCreateFile, onCreateFolder, onRename, onDelete, onRefresh }: Props) {
  const tree = useMemo(() => buildTree(entries, extraDirs), [entries, extraDirs]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const toggle = (path: string) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(path)) next.delete(path); else next.add(path);
    return next;
  });

  const renderNode = (node: Node, depth: number) => {
    const isDir = node.type === "directory";
    const isOpen = openPaths.includes(node.path);
    const isActive = activePath === node.path;
    const isExpanded = expanded.has(node.path);
    return (
      <div key={node.path}>
        <div
          className={`tree-row ${isActive ? "active" : ""} ${isOpen ? "open" : ""}`}
          style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => isDir ? toggle(node.path) : onOpenFile(node.path)}
          title={node.path}
        >
          {isDir ? (
            <>
              {isExpanded ? <ChevronDown size={13} className="tree-chevron" /> : <ChevronRight size={13} className="tree-chevron" />}
              <Folder size={14} className="tree-icon dir" />
            </>
          ) : (
            <>
              <span className="tree-chevron-spacer" />
              <FileCode2 size={14} className="tree-icon file" />
            </>
          )}
          <span className="tree-name">{node.name}</span>
          <span className="tree-actions">
            <button className="tree-action" title="Rename" onClick={e => { e.stopPropagation(); onRename(node.path, isDir); }}><Pencil size={11} /></button>
            <button className="tree-action danger" title="Delete" onClick={e => { e.stopPropagation(); onDelete(node.path, isDir); }}><Trash2 size={11} /></button>
          </span>
        </div>
        {isDir && isExpanded && node.children.map(child => renderNode(child, depth + 1))}
      </div>
    );
  };

  const allPaths = flattenPaths(tree);
  void allPaths;

  return (
    <div className="file-explorer">
      <div className="file-head">
        <span>FILES</span>
        <span className="file-head-actions">
          <button title="New file" onClick={onCreateFile}><FilePlus2 size={14} /></button>
          <button title="New folder" onClick={onCreateFolder}><FolderPlus size={14} /></button>
          <button title="Refresh" onClick={onRefresh}><RefreshCw size={13} /></button>
        </span>
      </div>
      <div className="tree-body">
        {tree.length === 0 ? (
          <div className="tree-empty">No files yet.<br />Ask SECONDS AI to generate a project.</div>
        ) : tree.map(node => renderNode(node, 0))}
      </div>
    </div>
  );
}
