import { useEffect, useReducer, useRef, useState } from "react";
import { useSystem } from "../../system.js";
import useFs from "../../hooks/useFs.js";
import { baseName } from "../../terminal/shell.js";
import { create, desktopDir, ensureDesktop, freeName, isCut, listDir, moveInto, openPath, paste, rename, sortItems } from "../../files.js";
import { fileKeys, folderMenu, itemMenu } from "./fileMenu.js";
import { CELL_H, CELL_W, ORIGIN_X, ORIGIN_Y, arrange, keepNew, layout, placeAt, shiftIcons, shifted } from "./grid.js";
import useSelection from "./useSelection.js";
import SelectionBand from "./SelectionBand.jsx";
import RenameInput from "../RenameInput.jsx";
import Icon from "../Icon.jsx";

const position = (cell) => ({ left: ORIGIN_X + cell.col * CELL_W, top: ORIGIN_Y + cell.row * CELL_H });

export default function DesktopIcons({ openMenu }) {
  const system = useSystem();
  const { user, notify, openApp } = system;
  const rootRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [, refresh] = useReducer((n) => n + 1, 0);
  const { selected, setSelected, band, startBand, press, pick } = useSelection(rootRef);
  useFs();

  const dir = desktopDir(user);
  const items = listDir(dir);
  const cells = layout(items.map((i) => i.name));
  const chosen = selected.filter((path) => items.some((i) => i.path === path));

  useEffect(() => keepNew(cells));

  useEffect(() => {
    window.addEventListener("resize", refresh);
    return () => window.removeEventListener("resize", refresh);
  }, []);

  useEffect(() => {
    const clear = (e) => !rootRef.current?.contains(e.target) && setSelected([]);
    document.addEventListener("mousedown", clear);
    return () => document.removeEventListener("mousedown", clear);
  }, [setSelected]);

  const warn = (error) => error && notify({ title: "Files", body: error });
  const open = (path) => warn(openPath(path, system));
  const openAll = (paths) => paths.forEach(open);
  const properties = (paths) => openApp("properties", { paths });

  const pasteHere = (x, y) => {
    ensureDesktop(user);
    const { error, names } = paste(user, dir);
    if (x !== undefined && names.length) placeAt(cells, names, x, y);
    setSelected(names.map((name) => `${dir}/${name}`));
    warn(error);
  };

  const add = (name, node, x, y) => {
    ensureDesktop(user);
    const free = freeName(dir, name);
    placeAt(cells, [free], x, y);
    const path = create(dir, free, node);
    setSelected([path]);
    setRenaming(path);
  };

  const finishRename = (path, value) => {
    const result = rename(user, path, value);
    warn(result.error);
    setRenaming(null);
    setSelected([result.path]);
    rootRef.current?.focus({ preventScroll: true });
  };

  const onDrop = ({ group, dx, dy, target }) => {
    if (target === rootRef.current) {
      shiftIcons(cells, group.map(baseName), dx, dy);
      refresh();
    } else if (target) warn(moveInto(user, group, target.dataset.dropDir));
  };

  const onContextMenu = (e) => {
    const path = e.target.closest("[data-icon]")?.dataset.icon;
    if (!path) {
      setSelected([]);
      const { clientX: x, clientY: y } = e;
      const menu = folderMenu({
        dir,
        system,
        writable: true,
        onSort: (sort) => {
          arrange(sortItems(items, sort).map((i) => i.name));
          refresh();
        },
        onCreate: (name, node) => add(name, node, x, y),
        onPaste: () => pasteHere(x, y),
        onProperties: properties,
      });
      return openMenu(e, menu);
    }
    const group = pick(path);
    openMenu(
      e,
      itemMenu({ paths: group, system, writable: true, report: warn, onOpen: openAll, onRename: setRenaming, onProperties: properties })
    );
  };

  const onKeyDown = (e) =>
    fileKeys(e, {
      chosen,
      all: items.map((i) => i.path),
      system,
      writable: true,
      report: warn,
      setSelected,
      onOpen: openAll,
      onRename: setRenaming,
      onPaste: () => pasteHere(),
    });

  const outlines = drag && drag.target === rootRef.current ? Object.entries(shifted(cells, drag.group.map(baseName), drag.dx, drag.dy)) : [];

  return (
    <>
      <div
        ref={rootRef}
        tabIndex={-1}
        data-drop-dir={dir}
        className="absolute inset-0 outline-none select-none"
        onPointerDown={startBand}
        onContextMenu={onContextMenu}
        onKeyDown={onKeyDown}
      >
        {outlines.map(([name, cell]) => (
          <div
            key={name}
            className="absolute border border-dashed border-ui-500/50 bg-accent-500/10 pointer-events-none"
            style={{ ...position(cell), width: CELL_W - 16, height: CELL_H - 12 }}
          />
        ))}
        {items.map((item) => {
          const { path, name, node, label } = item;
          const dragging = drag?.group.includes(path);
          const active = chosen.includes(path);
          const { left, top } = position(cells[name]);
          return (
            <div
              key={path}
              data-icon={path}
              data-drop-dir={node?.type === "dir" ? path : undefined}
              title={label}
              onPointerDown={(e) => press(e, path, { onDrag: setDrag, onDrop })}
              onDoubleClick={() => open(path)}
              style={{ left: left + (dragging ? drag.dx : 0), top: top + (dragging ? drag.dy : 0), width: CELL_W - 16 }}
              className={`absolute text-center cursor-pointer text-white px-1 py-1.5 rounded select-none touch-none data-[drop-hover]:bg-accent-500/50 ${
                dragging ? "opacity-80 z-[9600] pointer-events-none" : "transition-[left,top] duration-150"
              } ${
                active || dragging
                  ? "bg-accent-500/25 shadow-[0_0_0_1px_--alpha(var(--color-accent-500)/35%)]"
                  : "hover:bg-accent-500/25 hover:shadow-[0_0_0_1px_--alpha(var(--color-accent-500)/35%)]"
              }`}
            >
              <div className={`h-14 flex items-center justify-center pointer-events-none ${isCut(path) ? "opacity-40" : ""}`}>
                <Icon icon={item.icon} size="3rem" />
              </div>
              {renaming === path ? (
                <RenameInput initial={label} onDone={(value) => finishRename(path, value)} className="text-sm mt-1" />
              ) : (
                <div className="text-base mt-1 -mx-2 leading-tight pointer-events-none line-clamp-2 [overflow-wrap:anywhere]">{label}</div>
              )}
            </div>
          );
        })}
        <SelectionBand band={band} />
      </div>
    </>
  );
}
