import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import useFs from "../../hooks/useFs.js";
import { baseName, canRead, canWrite, cleanPath, getNode, inTrash, joinPath, parentOf } from "../../terminal/shell.js";
import { NEW_FOLDER, create, freeName, listDir, placesFor, rename, sortItems } from "../../files.js";
import Icon from "../Icon.jsx";
import RenameInput from "../RenameInput.jsx";

const button = "px-4 py-1.5 border outline-none whitespace-nowrap disabled:opacity-40";

export default function FileDialog({ mode, user, dir: initialDir, name: initialName = "", compact = false, onPick, onCancel }) {
  const viewer = { user };
  const [dir, setDir] = useState(initialDir);
  const [name, setName] = useState(initialName);
  const [picked, setPicked] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [error, setError] = useState("");
  const [replacing, setReplacing] = useState(null);
  const nameRef = useRef(null);
  useFs();

  const saving = mode === "save";
  const places = placesFor(user).filter(([, , path]) => !inTrash(path));
  const items = sortItems(listDir(dir), "name", { foldersFirst: true });
  const writable = canWrite(viewer, dir) && !inTrash(dir);

  const notice = replacing ? `"${baseName(replacing)}" already exists. Replace it?` : error || (saving && !writable ? "You can't save in this folder." : "");

  const go = (path) => {
    if (!canRead(viewer, path)) return setError(`You don't have permission to view "${path}".`);
    setError("");
    setPicked(null);
    setDir(path);
  };

  const choose = (item) => {
    setError("");
    if (item.node?.type === "dir") return go(item.path);
    setPicked(item.path);
    if (saving) setName(item.name);
  };

  const accept = (path = picked) => {
    if (!saving) return path && onPick(path);
    const value = name.trim();
    if (!value) return nameRef.current.focus();
    if (value.includes("/") || value === "." || value === "..") return setError(`"${value}" is not a valid name.`);
    const target = cleanPath(joinPath(dir, value));
    const node = getNode(target);
    if (node?.type === "dir") return go(target);
    if (node) return setReplacing(target);
    onPick(target);
  };

  const newFolder = () => {
    const [label, node] = NEW_FOLDER;
    setRenaming(create(dir, freeName(dir, label), node));
  };

  const finishRename = (path, value) => {
    setRenaming(null);
    const result = rename(user, path, value);
    if (result.error) setError(result.error);
    else go(result.path);
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] flex justify-center bg-black/50 ${compact ? "phone-text items-start pt-12" : "items-center"}`}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") replacing ? setReplacing(null) : onCancel();
      }}
    >
      <div className={`w-[38rem] max-w-[94vw] ${compact ? "h-[34rem]" : "h-[27rem]"} max-h-[calc(100dvh-4rem)] flex flex-col bg-surface/90 backdrop-blur-xl border border-ui-800/60 font-mono text-sm text-ui-300`}>
        <div className="shrink-0 bg-ui-950/70 border-b border-ui-900/30 px-3 py-2 text-base text-ui-400">{saving ? "Save As" : "Open File"}</div>

        {saving && (
          <form
            className="shrink-0 flex items-center gap-3 px-3 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              accept();
            }}
          >
            <span className="text-ui-500">Name</span>
            <input
              ref={nameRef}
              autoFocus={!compact}
              value={name}
              aria-label="File name"
              onChange={(e) => (setName(e.target.value), setPicked(null), setError(""))}
              onFocus={(e) => e.target.setSelectionRange(0, name.replace(/(.)\.\w+$/, "$1").length)}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 min-w-0 bg-black/50 border border-ui-900/50 px-2 py-1 outline-none text-ui-200 focus:border-accent-600"
            />
          </form>
        )}

        <div className="shrink-0 flex items-center gap-2 px-3 py-2">
          <button onClick={() => go(parentOf(dir))} disabled={dir === "/"} title="Up" className="w-8 h-8 shrink-0 text-ui-400 hover:text-ui-200 hover:bg-accent-900/40 disabled:opacity-30">
            <i className="fas fa-arrow-up text-xs" />
          </button>
          <span data-dir className="flex-1 min-w-0 truncate text-ui-200">{dir}</span>
          {saving && (
            <button onClick={newFolder} disabled={!writable} title="Create Folder" className="w-8 h-8 shrink-0 text-ui-400 hover:text-ui-200 hover:bg-accent-900/40 disabled:opacity-30">
              <i className="fas fa-folder-plus" />
            </button>
          )}
        </div>

        <div className={`flex-1 min-h-0 flex border-y border-ui-900/40 ${compact ? "flex-col" : ""}`}>
          <div className={compact ? "shrink-0 flex gap-1 p-2 overflow-x-auto border-b border-ui-900/40" : "term-scroll w-40 shrink-0 p-2 space-y-0.5 overflow-y-auto border-r border-ui-900/40"}>
            {places.map(([icon, label, path]) => (
              <button
                key={path}
                onClick={() => go(path)}
                className={`flex items-center gap-2 px-2 py-1 border whitespace-nowrap ${compact ? "shrink-0 text-xs" : "w-full"} ${
                  dir === path ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : `${compact ? "border-ui-900/40" : "border-transparent"} hover:bg-accent-900/30`
                }`}
              >
                <Icon icon={icon} size="1rem" />
                {label}
              </button>
            ))}
          </div>
          <div className="term-scroll flex-1 min-h-0 overflow-y-auto p-2">
            {items.map((item) => {
              const folder = item.node?.type === "dir";
              return (
                <div
                  key={item.path}
                  data-file={item.path}
                  onClick={() => renaming !== item.path && choose(item)}
                  onDoubleClick={() => !folder && accept(item.path)}
                  className={`flex items-center gap-2 px-2 py-1.5 cursor-pointer border ${
                    picked === item.path ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-transparent hover:bg-accent-900/30"
                  } ${saving && !folder ? "text-ui-300/50" : ""}`}
                >
                  <Icon icon={item.icon} size="1.25rem" className={saving && !folder ? "opacity-50" : ""} />
                  {renaming === item.path ? (
                    <RenameInput initial={item.name} onDone={(value) => finishRename(item.path, value)} className="text-sm" />
                  ) : (
                    <span className="truncate">{item.name}</span>
                  )}
                </div>
              );
            })}
            {!items.length && <div className="text-ui-800 p-2">// empty //</div>}
          </div>
        </div>

        <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 px-3 py-3">
          {notice && <span className={`min-w-0 break-words text-xs ${compact ? "w-full" : "flex-1"} ${replacing ? "text-ui-200" : "text-red-400"}`}>{notice}</span>}
          <button onClick={() => (replacing ? setReplacing(null) : onCancel())} className={`${button} border-ui-800/60 text-ui-400 hover:bg-accent-900/40`}>
            Cancel
          </button>
          {replacing ? (
            <button autoFocus onClick={() => onPick(replacing)} className={`${button} border-red-500/60 text-red-400 hover:bg-red-900/40`}>Replace</button>
          ) : (
            <button onClick={() => accept()} disabled={saving ? !writable || !name.trim() : !picked} className={`${button} border-ui-600 bg-accent-900/50 text-ui-100 hover:bg-accent-800/60`}>
              {saving ? "Save" : "Open"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
