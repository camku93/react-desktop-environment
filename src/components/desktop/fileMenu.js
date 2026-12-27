import { ICONS } from "../../data/apps.js";
import {
  DOCUMENTS, NEW_FOLDER, SORTS, canPaste, describe, hasMark, openAsRoot, openInTerminal, openers, restorable, restore, setClipboard, showHidden,
  terminalAt, toggleHidden, toggleMark, trash,
} from "../../files.js";
import { inTrash } from "../../terminal/shell.js";

export function itemMenu({ paths, system, writable, report, onOpen, onRename, onProperties }) {
  const [path] = paths;
  const many = paths.length > 1;
  const properties = { label: "Properties", fa: "fa-circle-info", action: () => onProperties(paths) };

  if (inTrash(path)) {
    return [
      { label: "Open", action: () => onOpen(paths), disabled: many },
      { label: "Restore", fa: "fa-rotate-left", disabled: !paths.every(restorable), action: () => report(restore(system.user, paths)) },
      "-",
      properties,
    ];
  }

  const { icon, node, launcher } = describe(path);
  const folder = node?.type === "dir";
  const apps = folder ? [] : openers(path, system);
  const plain = many || folder || launcher;
  const mark = (name, fa, on, off) => ({ label: hasMark(paths, name) ? off : on, fa, action: () => toggleMark(paths, name) });

  return [
    { label: plain ? "Open" : `Open With ${apps[0].label}`, icon: many ? undefined : icon, action: () => onOpen(paths) },
    !folder && { label: "Open With", disabled: many, items: apps.map((app) => ({ ...app, action: () => report(app.action()) })) },
    !folder && !launcher && { label: "Open in Terminal", fa: "fa-terminal", disabled: many, action: () => openInTerminal(path, system) },
    "-",
    { label: "Cut", fa: "fa-scissors", hint: "Ctrl+X", disabled: !writable, action: () => setClipboard(true, paths) },
    { label: "Copy", fa: "fa-copy", hint: "Ctrl+C", action: () => setClipboard(false, paths) },
    "-",
    mark("favorite", "fa-star", "Add to Favorites", "Remove from Favorites"),
    mark("pinned", "fa-thumbtack", "Pin", "Unpin"),
    "-",
    { label: "Rename...", fa: "fa-pen", hint: "F2", disabled: many || !writable, action: () => onRename(path) },
    { label: "Delete", fa: "fa-trash-can", hint: "Del", disabled: !writable, action: () => report(trash(system.user, paths)) },
    "-",
    properties,
  ].filter(Boolean);
}

export function folderMenu({ dir, system, writable, terminal = false, sort, reverse, onSort, onCreate, onPaste, onProperties }) {
  const arrangeBy = Object.entries(SORTS).map(([id, [label]]) => ({ label, checked: sort ? sort === id : undefined, action: () => onSort(id, reverse) }));
  if (sort) arrangeBy.push("-", { label: "Reversed Order", checked: reverse, action: () => onSort(sort, !reverse) });
  const arrangement = { label: "Arrange Items", items: arrangeBy };
  const properties = { label: "Properties", fa: "fa-circle-info", action: () => onProperties([dir]) };
  if (inTrash(dir)) return [arrangement, "-", properties];

  return [
    { label: "Create New Folder", fa: "fa-folder-plus", disabled: !writable, action: () => onCreate(...NEW_FOLDER) },
    {
      label: "Create New Document",
      fa: "fa-file-circle-plus",
      disabled: !writable,
      items: DOCUMENTS.map(([label, name, node]) => ({ label, icon: ICONS.document, action: () => onCreate(name, node) })),
    },
    "-",
    terminal && { label: "Open in Terminal", fa: "fa-terminal", action: () => terminalAt(dir, system) },
    { label: "Open as Root", fa: "fa-key", disabled: system.user === "root", action: () => openAsRoot(dir, system) },
    "-",
    arrangement,
    { label: "Organize by Name", disabled: sort === "name" && !reverse, action: () => onSort("name", false) },
    { label: "Show Hidden Files", checked: showHidden(), hint: "Ctrl+H", action: toggleHidden },
    "-",
    { label: "Paste", fa: "fa-paste", hint: "Ctrl+V", disabled: !writable || !canPaste(), action: onPaste },
    "-",
    properties,
  ].filter(Boolean);
}

export function fileKeys(e, { chosen, all, system, writable, report, setSelected, onOpen, onRename, onPaste }) {
  const key = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;
  const act = (run) => {
    e.preventDefault();
    run();
  };
  if (ctrl && key === "a") act(() => setSelected(all));
  else if (ctrl && key === "h") act(toggleHidden);
  else if (ctrl && key === "v") writable && act(onPaste);
  else if (key === "escape") setSelected([]);
  else if (!chosen.length) return;
  else if (key === "enter") act(() => onOpen(chosen));
  else if (ctrl && key === "c") !inTrash(chosen[0]) && act(() => setClipboard(false, chosen));
  else if (!writable) return;
  else if (ctrl && key === "x") act(() => setClipboard(true, chosen));
  else if (key === "f2") chosen.length === 1 && act(() => onRename(chosen[0]));
  else if (key === "delete") act(() => report(trash(system.user, chosen)));
}
