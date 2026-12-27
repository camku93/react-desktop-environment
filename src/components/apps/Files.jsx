import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSystem } from "../../system.js";
import useFs from "../../hooks/useFs.js";
import { getNode, realPath, parentOf, cleanPath, baseName, canRead, canWrite, fileSize, inTrash } from "../../terminal/shell.js";
import {
  create, describe, desktopDir, ensureTrash, favorites, freeName, isCut, listDir, moveInto, openPath, paste, placesFor, rename, sortItems, trashFiles,
} from "../../files.js";
import { fileKeys, folderMenu, itemMenu } from "../desktop/fileMenu.js";
import Properties from "./Properties.jsx";
import { layout, placeAt } from "../desktop/grid.js";
import useSelection from "../desktop/useSelection.js";
import SelectionBand from "../desktop/SelectionBand.jsx";
import ContextMenu from "../desktop/ContextMenu.jsx";
import Icon from "../Icon.jsx";
import RenameInput from "../RenameInput.jsx";
import { homeOf } from "../../login.js";

const sizeLabel = (node) => {
  const n = fileSize(node);
  if (node.type === "dir") return `${node.children.length} items`;
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

export default function Files({ initialPath, root = false, compact = false }) {
  const session = useSystem();
  const { openApp } = session;
  const user = root ? "root" : session.user;
  const system = { openApp, user };
  const viewer = { user };
  const home = homeOf(user);
  const bin = trashFiles(user);
  const PLACES = placesFor(user);
  initialPath ||= home;
  const [trail, setTrail] = useState({ list: [initialPath], index: 0 });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [notice, setNotice] = useState("");
  const [drag, setDrag] = useState(null);
  const [sorting, setSorting] = useState({ sort: "name", reverse: false });
  const [details, setDetails] = useState(null);
  const paneRef = useRef(null);
  const { selected, setSelected, band, startBand, press, pick } = useSelection(paneRef);
  useFs();

  const path = trail.list[trail.index];
  const node = getNode(path);

  const go = (target) => {
    if (/^trash:/.test(target)) target = bin + target.replace(/^trash:\/*/, "/");
    const next = cleanPath(target);
    if (next === bin) ensureTrash(user);
    const dest = getNode(next);
    if (dest?.type !== "dir") return setError(`The folder "${target}" does not exist.`);
    if (!canRead(viewer, next)) return setError(`You don't have permission to view "${next}".`);
    setError("");
    setSelected([]);
    setTrail((t) => ({ list: [...t.list.slice(0, t.index + 1), next], index: t.index + 1 }));
  };

  const step = (delta) => {
    setSelected([]);
    setError("");
    setTrail((t) => ({ ...t, index: Math.max(0, Math.min(t.list.length - 1, t.index + delta)) }));
  };

  const open = (item) => (item.node?.type === "dir" ? go(item.path) : setError(openPath(item.path, system) || ""));

  const isDir = (item) => item.node?.type === "dir";
  const items = sortItems(listDir(path), sorting.sort, { reverse: sorting.reverse, foldersFirst: sorting.sort === "name" });
  const starred = favorites(user);
  const shownPath = path === bin || path.startsWith(bin + "/") ? `trash:///${path.slice(bin.length + 1)}` : path;
  const chosen = selected.filter((p) => items.some((i) => i.path === p));
  const only = chosen.length === 1 ? describe(chosen[0]) : null;
  const writable = canWrite(viewer, path) && !inTrash(path);
  const problem = error || (node?.type === "dir" ? "" : `The folder "${path}" no longer exists.`);

  const flash = (text) => {
    if (!text) return;
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  };

  const openAll = (paths) => {
    if (paths.length === 1) return open(describe(paths[0]));
    paths.forEach((p) => flash(openPath(p, system)));
  };

  const properties = (paths) => (compact ? setDetails(paths) : openApp("properties", { paths, root }));

  const pasteHere = () => {
    const { error, names } = paste(user, path);
    setSelected(names.map((name) => (path === "/" ? "" : path) + "/" + name));
    flash(error);
  };

  const add = (name, fresh) => {
    const target = create(path, freeName(path, name), fresh);
    setSelected([target]);
    setRenaming(target);
  };

  const finishRename = (target, value) => {
    const result = rename(user, target, value);
    flash(result.error);
    setRenaming(null);
    setSelected([result.path]);
    paneRef.current?.focus({ preventScroll: true });
  };

  const onDrop = ({ group, x, y, target }) => {
    if (!target) return;
    const dir = target.dataset.dropDir;
    const desktop = desktopDir();
    if (dir === desktop && !target.closest("[data-window]")) {
      const taken = group.filter((p) => parentOf(realPath(p)) !== realPath(desktop) && getNode(`${desktop}/${baseName(p)}`));
      const placed = group.filter((p) => !taken.includes(p)).map(baseName);
      placeAt(layout(listDir(desktop).map((i) => i.name)), placed, x, y);
    }
    flash(moveInto(user, group, dir));
  };

  const openMenu = (e, item = null) => {
    e.preventDefault();
    e.stopPropagation();
    if (problem) return;
    const group = item ? pick(item.path) : [];
    if (!item) setSelected([]);
    const shared = { system, writable, onProperties: properties };
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: item
        ? itemMenu({ ...shared, paths: group, report: flash, onOpen: openAll, onRename: setRenaming })
        : folderMenu({ ...shared, ...sorting, dir: path, terminal: true, onSort: (sort, reverse) => setSorting({ sort, reverse }), onCreate: add, onPaste: pasteHere }),
    });
  };

  const onKeyDown = (e) =>
    fileKeys(e, {
      chosen,
      all: items.map((i) => i.path),
      system,
      writable,
      report: flash,
      setSelected,
      onOpen: openAll,
      onRename: setRenaming,
      onPaste: pasteHere,
    });

  const navButton = "w-7 h-7 flex items-center justify-center text-ui-400 hover:text-ui-200 hover:bg-accent-900/40 disabled:opacity-30 disabled:hover:bg-transparent";

  if (details) return <Properties initialPaths={details} root={root} onClose={() => setDetails(null)} />;

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full font-mono text-sm text-ui-300">
      {root && <div className="mb-2 px-2 py-0.5 text-center text-xs border border-red-500/60 bg-red-900/40 text-red-300 shrink-0">Elevated Privileges</div>}
      <div className="flex items-center gap-1 pb-2 border-b border-ui-900/40 shrink-0">
        <button className={navButton} onClick={() => step(-1)} disabled={trail.index === 0} title="Back">
          <i className="fas fa-arrow-left text-xs" />
        </button>
        <button className={navButton} onClick={() => step(1)} disabled={trail.index === trail.list.length - 1} title="Forward">
          <i className="fas fa-arrow-right text-xs" />
        </button>
        <button className={navButton} onClick={() => go(parentOf(path))} disabled={path === "/" || path === bin} title="Up">
          <i className="fas fa-arrow-up text-xs" />
        </button>
        <input
          value={editing ?? shownPath}
          onChange={(e) => setEditing(e.target.value)}
          onFocus={() => setEditing(shownPath)}
          onBlur={() => setEditing(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              go(editing.replace(/^~/, home));
              e.currentTarget.blur();
            }
          }}
          spellCheck={false}
          className="flex-1 min-w-0 bg-black/50 border border-ui-900/50 px-2 py-1 outline-none text-ui-300 focus:border-accent-600"
        />
      </div>

      {compact && (
        <div className="flex gap-1 py-2 overflow-x-auto shrink-0 border-b border-ui-900/40">
          {PLACES.map(([icon, label, target]) => (
            <button
              key={target}
              onClick={() => go(target)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 shrink-0 border text-xs ${
                path === target ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-ui-900/40 text-ui-400"
              }`}
            >
              <Icon icon={icon} size="1rem" />
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {!compact && (
          <div className="term-scroll w-40 shrink-0 border-r border-ui-900/40 py-2 pr-2 space-y-0.5 overflow-y-auto">
            <div className="text-ui-600 text-xs px-2 pb-1">Places</div>
            {PLACES.map(([icon, label, target]) => (
              <div
                key={target}
                data-drop-dir={target}
                onClick={() => go(target)}
                className={`data-[drop-hover]:bg-accent-500/50 flex items-center gap-2 px-2 py-1 cursor-pointer border ${
                  path === target ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-transparent hover:bg-accent-900/30"
                }`}
              >
                <Icon icon={icon} size="1rem" />
                <span className="truncate">{label}</span>
              </div>
            ))}
            {starred.length > 0 && <div className="text-ui-600 text-xs px-2 pt-2 pb-1">Favorites</div>}
            {starred.map((item) => (
              <div
                key={item.path}
                title={item.path}
                data-drop-dir={isDir(item) ? item.path : undefined}
                onClick={() => open(item)}
                className={`data-[drop-hover]:bg-accent-500/50 flex items-center gap-2 px-2 py-1 cursor-pointer border ${
                  path === item.path ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-transparent hover:bg-accent-900/30"
                }`}
              >
                <Icon icon={item.icon} size="1rem" />
                <span className="truncate">{item.label}</span>
              </div>
            ))}
          </div>
        )}

        <div
          ref={paneRef}
          data-drop-dir={path}
          className="term-scroll flex-1 min-h-0 overflow-y-auto p-2 outline-none select-none"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={compact ? undefined : startBand}
          onContextMenu={(e) => openMenu(e)}
        >
          {problem ? (
            <div className="text-red-400 p-2">{problem}</div>
          ) : items.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {items.map((item) => {
                const { path: target, name, label } = item;
                const active = chosen.includes(target);
                return (
                  <div
                    key={target}
                    data-icon={target}
                    data-drop-dir={isDir(item) ? target : undefined}
                    title={name}
                    onPointerDown={compact ? undefined : (e) => press(e, target, { onDrag: setDrag, onDrop })}
                    onClick={compact ? () => open(item) : undefined}
                    onDoubleClick={compact ? undefined : () => open(item)}
                    onContextMenu={(e) => openMenu(e, item)}
                    className={`relative flex flex-col items-center gap-1 p-1.5 cursor-pointer border select-none data-[drop-hover]:bg-accent-500/50 ${
                      active ? "bg-accent-500/25 border-ui-500/40" : "border-transparent hover:bg-accent-900/30"
                    } ${drag?.group.includes(target) || isCut(target) ? "opacity-40" : ""}`}
                  >
                    {item.pinned && <i className="fas fa-thumbtack absolute top-1 right-1 text-[length:calc(0.6rem*var(--type-scale))] text-ui-400" />}
                    <Icon icon={item.icon} size="2.5rem" className={item.link ? "opacity-70" : ""} />
                    {renaming === target ? (
                      <RenameInput initial={label} onDone={(value) => finishRename(target, value)} className="text-xs" />
                    ) : (
                      <span className={`text-xs text-center [overflow-wrap:anywhere] line-clamp-2 ${active ? "text-ui-100" : ""}`}>{label}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-ui-800 p-2">// empty //</div>
          )}
        </div>
      </div>

      <div className={`border-t border-ui-900/40 pt-1 text-xs shrink-0 truncate ${notice ? "text-red-400" : "text-ui-500"}`}>
        {notice || (only?.node ? `"${only.name}" — ${sizeLabel(only.node)}` : chosen.length ? `${chosen.length} items selected` : `${items.length} item${items.length === 1 ? "" : "s"}`)}
      </div>
      <SelectionBand band={band} floating />
      {drag &&
        createPortal(
          <div className="fixed z-[9600] pointer-events-none opacity-80" style={{ left: drag.x + 8, top: drag.y + 8 }}>
            <Icon icon={describe(drag.group[0]).icon} size="2.5rem" />
            {drag.group.length > 1 && (
              <span className="absolute -top-1 -right-2 px-1 bg-accent-800 text-ui-100 font-mono text-xs">{drag.group.length}</span>
            )}
          </div>,
          document.body
        )}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
