import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/language/json/json.worker?worker";
import cssWorker from "monaco-editor/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/language/html/html.worker?worker";
import tsWorker from "monaco-editor/language/typescript/ts.worker?worker";

const env = self as unknown as { MonacoEnvironment?: monaco.Environment };
env.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") return new cssWorker();
    if (label === "html" || label === "handlebars" || label === "razor") return new htmlWorker();
    if (label === "typescript" || label === "javascript") return new tsWorker();
    return new editorWorker();
  }
};

monaco.editor.defineTheme("seconds-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [],
  colors: {
    "editor.background": "#0b0b0b",
    "editor.foreground": "#e8e8e8",
    "editor.lineHighlightBackground": "#141414",
    "editorLineNumber.foreground": "#4a4a4a",
    "editorLineNumber.activeForeground": "#cfcfcf",
    "editorIndentGuide.background1": "#1d1d1d",
    "editorWidget.background": "#101010",
    "editorWidget.border": "#2c2c2c",
    "editorCursor.foreground": "#ffffff",
    "editor.selectionBackground": "#3a3a3a",
    "editor.inactiveSelectionBackground": "#262626",
    "scrollbarSlider.background": "#2a2a2a",
    "scrollbarSlider.hoverBackground": "#3d3d3d",
    "scrollbarSlider.activeBackground": "#4a4a4a",
    "minimap.background": "#0b0b0b"
  }
});

const EXT_LANGUAGE: Record<string, string> = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript",
  json: "json", html: "html", htm: "html", css: "css", scss: "scss", less: "less",
  md: "markdown", py: "python", java: "java", sql: "sql", xml: "xml", svg: "xml",
  yaml: "yaml", yml: "yaml", sh: "shell", bash: "shell", toml: "ini", ini: "ini",
  graphql: "graphql", go: "go", rs: "rust", c: "c", cpp: "cpp", h: "c", cs: "csharp",
  php: "php", rb: "ruby", swift: "swift", kt: "kotlin", lua: "lua", r: "r"
};

export function languageForPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  return EXT_LANGUAGE[ext] || "plaintext";
}

type Props = {
  path: string;
  content: string;
  fontSize: number;
  onChange: (path: string, value: string) => void;
  onSave: (path: string) => void;
};

export default function CodeEditor({ path, content, fontSize, onChange, onSave }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const pathRef = useRef(path);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  pathRef.current = path;
  onChangeRef.current = onChange;
  onSaveRef.current = onSave;

  useEffect(() => {
    if (!hostRef.current) return;
    const editor = monaco.editor.create(hostRef.current, {
      value: content,
      language: languageForPath(path),
      theme: "seconds-dark",
      fontSize,
      fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
      fontLigatures: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
      tabSize: 2,
      insertSpaces: true,
      renderWhitespace: "selection",
      padding: { top: 10, bottom: 10 },
      smoothScrolling: true,
      cursorBlinking: "smooth",
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      find: { addExtraSpaceOnTop: false },
      occurrencesHighlight: "singleFile",
      renderLineHighlight: "line"
    });
    editorRef.current = editor;

    const changeSub = editor.onDidChangeModelContent(() => {
      onChangeRef.current(pathRef.current, editor.getValue());
    });
    const saveAction = editor.addAction({
      id: "seconds.save",
      label: "Save File",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => onSaveRef.current(pathRef.current)
    });

    return () => {
      changeSub.dispose();
      saveAction.dispose();
      editor.dispose();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch file: replace model content/language.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelLanguage(model, languageForPath(path));
      if (model.getValue() !== content) {
        const pos = editor.getPosition();
        model.setValue(content);
        if (pos) editor.setPosition(pos);
      }
    }
  }, [path, content]);

  useEffect(() => {
    editorRef.current?.updateOptions({ fontSize });
  }, [fontSize]);

  return <div ref={hostRef} className="monaco-host" />;
}
