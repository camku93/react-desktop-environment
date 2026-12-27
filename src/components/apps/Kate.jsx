import config from "../../../site.config.js";
import { useEffect, useRef, useState } from "react";
import { useSystem } from "../../system.js";
import { homeOf } from "../../login.js";
import { getNode, canRead, canWrite, writeFile, saveFs, baseName, joinPath, parentOf } from "../../terminal/shell.js";
import { freeName } from "../../files.js";
import FileDialog from "./FileDialog.jsx";

const shortPath = (path, home) => (!path ? "" : path === home || path.startsWith(home + "/") ? "~" + path.slice(home.length) : path);

function load(path, viewer) {
  const node = path ? getNode(path) : null;
  if (!node) return { text: "", message: path ? "[ New File ]" : "" };
  if (node.type === "dir") return { text: "", message: "That's a folder", path: null };
  if (!canRead(viewer, path)) return { text: "", message: "[ Permission denied ]", path: null };
  if (node.binary) return { text: "", message: "Can't open a program", path: null };
  const text = (node.content ?? "").replace(/\n$/, "");
  const n = text ? text.split("\n").length : 0;
  return { text, message: `[ Read ${n} line${n === 1 ? "" : "s"} ]` };
}

export default function Kate({ initialPath, initialDir, root = false, compact = false, onClose, onGuard }) {
  const system = useSystem();
  const user = root ? "root" : system.user;
  const viewer = { user: user || config.username };
  const home = homeOf(user);
  const first = load(initialPath, viewer);
  const [path, setPath] = useState(first.path === null ? null : initialPath || null);
  const [dir, setDir] = useState(() => {
    if (path) return parentOf(path);
    const options = [initialDir, `${home}/documents`, home];
    return options.find((d) => d && getNode(d)?.type === "dir") ?? "/";
  });
  const [text, setText] = useState(first.text);
  const [saved, setSaved] = useState(first.text);
  const [message, setMessage] = useState(first.message);
  const [naming, setNaming] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const areaRef = useRef(null);
  const modified = text !== saved;

  const write = (target) => {
    if (!canWrite(viewer, target)) return setMessage("[ Permission denied ]"), false;
    if (!writeFile(target, text && !text.endsWith("\n") ? text + "\n" : text)) return setMessage("[ Can't write there ]"), false;
    saveFs();
    setPath(target);
    setDir(parentOf(target));
    setSaved(text);
    const n = text ? text.split("\n").length : 0;
    setMessage(`[ Wrote ${n} line${n === 1 ? "" : "s"} ]`);
    return true;
  };

  const open = (target) => {
    const next = load(target, viewer);
    setPath(next.path === null ? null : target);
    if (next.path !== null) setDir(parentOf(target));
    setText(next.text);
    setSaved(next.text);
    setMessage(next.message);
  };

  const guard = (action) => (modified ? setConfirm(() => action) : action());

  useEffect(() => {
    if (!modified) return;
    onGuard?.((leave) => {
      setDialog(null);
      setNaming(null);
      setConfirm(() => leave);
    });
    return () => onGuard?.(null);
  }, [modified, onGuard]);

  const finish = () => {
    if (!confirm) return;
    confirm();
    setConfirm(null);
  };

  const saveTo = (target) => {
    setDialog(null);
    setNaming(null);
    if (write(target)) finish();
  };

  const submitName = () => {
    const name = naming.trim();
    if (!name) return;
    if (name.includes("/") || name === "." || name === ".." || getNode(joinPath(dir, name))) {
      setNaming(null);
      return setDialog({ mode: "save", name: name.includes("/") ? baseName(name) : name });
    }
    saveTo(joinPath(dir, name));
  };

  const save = () => (path ? saveTo(path) : setNaming(freeName(dir, "Untitled.txt")));

  const buttons = confirm
    ? [
        ["Save", save],
        ["Discard", () => { const action = confirm; setConfirm(null); action(); }],
        ["Cancel", () => setConfirm(null)],
      ]
    : [
        ["New", () => guard(() => { setPath(null); setText(""); setSaved(""); setMessage(""); })],
        ["Open", () => guard(() => setDialog({ mode: "open" }))],
        ["Save", save],
        ["Save As", () => setDialog({ mode: "save", name: path ? baseName(path) : freeName(dir, "Untitled.txt") })],
        ["Close", () => guard(() => onClose?.())],
      ];

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 font-mono text-sm">
      <div className="tui-bar px-2 flex justify-between gap-2 shrink-0">
        <span>Kate</span>
        <span className="truncate">{shortPath(path, home) || "Untitled"}</span>
        <span className="shrink-0">{modified ? "Modified" : ""}</span>
      </div>
      <textarea
        ref={areaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        className="term-scroll flex-1 min-h-0 w-full resize-none bg-transparent text-ui-300 caret-accent-400 outline-none p-1 leading-relaxed"
      />
      <div className="shrink-0 min-h-[1.75em] px-1 flex items-center text-ui-300">
        {naming !== null ? (
          <form className="flex flex-1 min-w-0 items-center gap-2" onSubmit={(e) => { e.preventDefault(); submitName(); }}>
            <span className="tui-bar px-1 max-w-[60%] truncate">Save in {shortPath(dir, home)}/</span>
            <input
              autoFocus
              value={naming}
              aria-label="File name"
              onChange={(e) => setNaming(e.target.value)}
              onFocus={(e) => e.target.setSelectionRange(0, naming.replace(/(.)\.\w+$/, "$1").length)}
              onKeyDown={(e) => e.key === "Escape" && setNaming(null)}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 min-w-0 bg-transparent outline-none text-ui-200"
            />
          </form>
        ) : confirm ? (
          <span className="mx-auto tui-bar px-1">Save modified file?</span>
        ) : (
          message && <span className="mx-auto tui-bar px-1">{message}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-1 shrink-0 pt-1">
        {(naming !== null ? [["Save", submitName], ["Cancel", () => setNaming(null)]] : buttons).map(([label, action]) => (
          <button
            key={label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={action}
            className="flex-1 px-1.5 py-2 text-xs whitespace-nowrap border border-ui-900/60 bg-ui-950/40 text-ui-300 active:bg-accent-800 active:text-ui-100"
          >
            {label}
          </button>
        ))}
      </div>
      {dialog && (
        <FileDialog
          {...dialog}
          user={user}
          dir={dir}
          compact={compact}
          onPick={(target) => (dialog.mode === "save" ? saveTo(target) : (setDialog(null), open(target)))}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
