import { SONGS } from "./data/songs.js";
import { photoIndex } from "./data/photos.js";
import { ICONS, LAUNCHER, execOf, launcherFile, launcherNode } from "./data/apps.js";
import { music } from "./music.js";
import { homeOf } from "./login.js";
import { carryPosition } from "./components/desktop/grid.js";
import { quoteArg } from "./terminal/parser.js";
import {
  fs, getNode, lgetNode, realPath, joinPath, parentOf, baseName, canRead, canWrite, addEntry, removeEntry, moveTree, copyTree,
  fileSize, mediaName, inTrash, isTrashed, holdsTrash, hasPassword, noPasswordSudo, saveFs, changed,
} from "./terminal/shell.js";

export const placesFor = (user) => {
  const home = homeOf(user);
  const bin = trashFiles(user);
  return [
    [ICONS.home, "Home", home],
    [ICONS.desktop, "Desktop", `${home}/desktop`],
    [ICONS.document, "Documents", `${home}/documents`],
    [ICONS.music, "Music", `${home}/music`],
    [ICONS.pictures, "Pictures", `${home}/pictures`],
    [ICONS.drive, "File System", "/"],
    [ICONS.trash, "Trash", bin],
  ].filter(([, , path]) => path === bin || getNode(path));
};

export const desktopDir = (user) => `${homeOf(user)}/desktop`;

function readLauncher(name, node) {
  if (!name.endsWith(".desktop") || !node?.content?.startsWith("[Desktop Entry]")) return null;
  const field = (key) => node.content.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1].trim();
  const label = field("Name");
  const exec = field("Exec");
  const url = /^https?:\/\//.test(field("URL")) ? field("URL") : null;
  return label && (exec || url) ? { label, exec, url, icon: ICONS[field("Icon")] || ICONS.program } : null;
}

const iconFor = (name, node) => {
  if (node?.type === "dir") return ICONS.files;
  if (/\.mp3$/.test(name)) return ICONS.music;
  if (/\.(jpe?g|png)$/i.test(name)) return ICONS.image;
  return node?.binary ? ICONS.program : ICONS.document;
};

export function describe(path) {
  const name = baseName(path);
  const node = getNode(path);
  const own = lgetNode(path);
  const launcher = readLauncher(name, node);
  return { path, name, node, launcher, link: own?.type === "link", pinned: own?.pinned, label: launcher?.label ?? name, icon: launcher?.icon ?? iconFor(mediaName(path), node) };
}

const HIDDEN_KEY = "desktop-show-hidden";
export const showHidden = () => localStorage.getItem(HIDDEN_KEY) === "1";

export function toggleHidden() {
  localStorage.setItem(HIDDEN_KEY, showHidden() ? "0" : "1");
  changed();
}

export function listDir(dir) {
  const node = getNode(dir);
  const all = showHidden();
  return node?.type === "dir" ? node.children.filter((c) => all || !c.startsWith(".")).map((c) => describe(joinPath(dir, c))) : [];
}

export function launch(entry, { openApp, user }) {
  if (entry.href) window.open(entry.href, "_blank");
  else if (entry.path) openApp("files", { path: entry.path.replace(/^~/, homeOf(user)) });
  else openApp(entry.id);
}

export function openPath(path, { openApp, user }) {
  const { name, node, launcher } = describe(path);
  if (!node) return `"${name}" does not exist.`;
  if (node.type === "dir") return openApp("files", { path, root: user === "root" });
  if (!canRead({ user }, path)) return `You don't have permission to open "${name}".`;
  node.atime = Date.now();
  if (launcher?.url) return void window.open(launcher.url, "_blank");
  if (launcher) {
    const app = LAUNCHER.find((e) => execOf(e) === launcher.exec);
    return app ? launch(app, { openApp, user }) : openApp("terminal", { command: launcher.exec });
  }
  const song = SONGS.findIndex((s) => s.file.endsWith("/" + mediaName(path)));
  if (song >= 0) {
    openApp("music");
    return void music.play(song);
  }
  const photo = photoIndex(mediaName(path));
  if (photo >= 0) return openApp("viewer", { index: photo, stamp: Date.now() });
  if (node.binary) return `"${name}" is a program and can't be opened here.`;
  openApp("kate", { path, root: user === "root", stamp: Date.now() });
}

export function freeName(dir, name) {
  const [, base, ext] = name.match(/^(.*?)(\.\w+)?$/);
  let next = name;
  for (let n = 2; lgetNode(joinPath(dir, next)); n++) next = `${base} ${n}${ext ?? ""}`;
  return next;
}

export function create(dir, name, node) {
  addEntry(joinPath(dir, name), structuredClone(node));
  saveFs();
  return joinPath(dir, name);
}

export const NEW_FOLDER = ["New Folder", { type: "dir", children: [] }];
export const DOCUMENTS = [
  ["Empty Document", "Untitled Document", { type: "file", content: "" }],
  ["Text File", "New File.txt", { type: "file", content: "" }],
  ["Shell Script", "script.sh", { type: "file", content: "#!/bin/zsh\n", mode: 0o755 }],
];

export function ensureDesktop(user) {
  const dir = desktopDir(user);
  if (!getNode(dir)) addEntry(dir, { type: "dir", children: [] });
  return dir;
}

export const onDesktop = (user, entry) => !!getNode(joinPath(desktopDir(user), launcherFile(entry)));

export function addToDesktop(user, entry) {
  create(ensureDesktop(user), launcherFile(entry), launcherNode(entry));
}

export function rename(user, path, value) {
  const next = value.trim();
  const { name, label, launcher, node } = describe(path);
  if (!next || next === label) return { path };
  if (launcher) {
    node.content = node.content.replace(/^Name=.*$/m, () => `Name=${next}`);
    saveFs();
    return { path };
  }
  if (holdsTrash(path)) return { path, error: `"${name}" can't be renamed.` };
  if (next.includes("/") || next === "." || next === "..") return { path, error: `"${next}" is not a valid name.` };
  const dir = parentOf(path);
  const dest = joinPath(dir, next);
  if (lgetNode(dest)) return { path, error: `"${next}" already exists.` };
  if (realPath(dir) === realPath(desktopDir())) carryPosition(name, next);
  moveTree(path, dest);
  saveFs();
  return { path: dest };
}

export function moveInto(user, paths, dir) {
  const viewer = { user };
  if (getNode(dir)?.type !== "dir") return `The folder "${baseName(dir)}" no longer exists.`;
  if (inTrash(dir)) return trash(user, paths);
  const target = realPath(dir);
  let error;
  for (const path of paths) {
    const name = baseName(path);
    const src = joinPath(realPath(parentOf(path)), name);
    if (parentOf(src) === target || !lgetNode(src)) continue;
    if (!canWrite(viewer, target)) error = `You don't have permission to move files into ${dir}.`;
    else if (!canWrite(viewer, parentOf(src))) error = `You don't have permission to move "${name}".`;
    else if (target === src || target.startsWith(src + "/")) error = `You can't move "${name}" into itself.`;
    else if (lgetNode(joinPath(target, name))) error = `"${name}" already exists in ${baseName(target) || "/"}.`;
    else if (holdsTrash(src) && !isTrashed(src)) error = `"${name}" can't be moved.`;
    else {
      moveTree(src, joinPath(target, name));
      dropInfo(src);
    }
  }
  saveFs();
  return error;
}

export const trashFiles = (user) => `${homeOf(user)}/.local/share/Trash/files`;
const infoFor = (path) => path.replace(/\/files\/([^/]+)$/, "/info/$1.trashinfo");

function dropInfo(path) {
  if (isTrashed(path) && baseName(parentOf(path)) === "files") removeEntry(infoFor(path));
}

export function ensureTrash(user) {
  let cur = homeOf(user);
  for (const part of [".local", "share", "Trash", "files"]) {
    cur = joinPath(cur, part);
    if (!getNode(cur)) addEntry(cur, { type: "dir", children: [] });
  }
  const info = joinPath(parentOf(cur), "info");
  if (!getNode(info)) addEntry(info, { type: "dir", children: [] });
  return cur;
}

export function trash(user, paths) {
  const bin = ensureTrash(user);
  let error;
  for (const path of paths) {
    if (inTrash(path) || !lgetNode(path)) continue;
    const name = baseName(path);
    if (!canWrite({ user }, parentOf(path)) || holdsTrash(path)) {
      error = `"${name}" can't be moved to the trash.`;
      continue;
    }
    const kept = joinPath(bin, freeName(bin, name));
    const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19);
    addEntry(infoFor(kept), { type: "file", content: `[Trash Info]\nPath=${path}\nDeletionDate=${date}\n` });
    moveTree(path, kept);
  }
  saveFs();
  return error;
}

export const restorable = (path) => !!getNode(infoFor(path)) && isTrashed(path);

export function restore(user, paths) {
  let error;
  for (const path of paths) {
    const origin = getNode(infoFor(path))?.content.match(/^Path=(.*)$/m)?.[1];
    if (!origin) continue;
    const parts = parentOf(origin).split("/").filter(Boolean);
    const blocked = !canWrite({ user }, parentOf(origin)) || parts.some((_, i) => getNode("/" + parts.slice(0, i + 1).join("/"))?.type === "file");
    if (blocked) error = `"${baseName(origin)}" can't be restored to ${parentOf(origin)}.`;
    else if (lgetNode(origin)) error = `"${baseName(origin)}" already exists in ${parentOf(origin)}.`;
    else {
      parts.reduce((dir, part) => {
        const next = joinPath(dir, part);
        if (!getNode(next)) addEntry(next, { type: "dir", children: [] });
        return next;
      }, "/");
      moveTree(path, origin);
      dropInfo(path);
    }
  }
  saveFs();
  return error;
}

let clipboard = null;
export const isCut = (path) => !!clipboard?.cut && clipboard.paths.includes(path);
export const canPaste = () => !!clipboard?.paths.some(lgetNode);

export function setClipboard(cut, paths) {
  clipboard = { cut, paths };
  changed();
}

function copyName(dir, name) {
  const [, base, ext = ""] = name.match(/^(.+?)(\.\w+)?$/);
  let next = name;
  for (let n = 1; lgetNode(joinPath(dir, next)); n++) next = `${base} (copy${n > 1 ? ` ${n}` : ""})${ext}`;
  return next;
}

export function paste(user, dir) {
  if (!canPaste()) return { names: [] };
  const viewer = { user };
  const { cut, paths } = clipboard;
  if (cut) {
    clipboard = null;
    const error = moveInto(user, paths, dir);
    return { error, names: paths.map(baseName).filter((name) => lgetNode(joinPath(dir, name))) };
  }
  const names = [];
  let error;
  if (!canWrite(viewer, dir)) return { error: `You don't have permission to paste into ${dir}.`, names };
  for (const path of paths) {
    const name = baseName(path);
    if (!lgetNode(path)) continue;
    if (!canRead(viewer, path)) error = `You don't have permission to copy "${name}".`;
    else if ((realPath(dir) + "/").startsWith(realPath(path) + "/")) error = `You can't copy "${name}" into itself.`;
    else {
      const next = copyName(dir, name);
      copyTree(path, joinPath(dir, next), (p) => canRead(viewer, p));
      names.push(next);
    }
  }
  saveFs();
  return { error, names };
}

export const hasMark = (paths, mark) => paths.every((p) => lgetNode(p)?.[mark]);

export function toggleMark(paths, mark) {
  const on = !hasMark(paths, mark);
  for (const node of paths.map(lgetNode)) {
    if (on) node[mark] = true;
    else delete node[mark];
  }
  saveFs();
}

export const favorites = (user) =>
  Object.keys(fs)
    .filter((path) => fs[path].favorite && !inTrash(path) && canRead({ user }, path))
    .map(describe);

const isSong = (path) => SONGS.some((s) => s.file.endsWith("/" + mediaName(path)));

const TYPES = [
  [/\.jpe?g$/i, "Image", "image/jpeg"],
  [/\.png$/i, "Image", "image/png"],
  [/\.mp3$/i, "MP3 audio", "audio/mpeg"],
  [/\.desktop$/, "Desktop launcher", "application/x-desktop"],
  [/\.sh$/, "Shell script", "application/x-shellscript"],
  [/\.log$/, "Application log", "text/x-log"],
  [/\.trashinfo$/, "Trash info", "application/x-trashinfo"],
];

export function typeOf({ path, node, link }) {
  if (!node) return ["Link (broken)", "inode/symlink"];
  if (node.type === "dir") return [link ? "Link to folder" : "Folder", "inode/directory"];
  const known = TYPES.find(([re]) => re.test(mediaName(path)));
  if (known) return known.slice(1);
  if (node.binary) return ["Program", "application/x-executable"];
  return node.content?.startsWith("#!") ? ["Shell script", "application/x-shellscript"] : ["Plain text document", "text/plain"];
}

const EPOCH = new Date(2024, 5, 6).getTime();
export const modified = (node) => node?.mtime ?? EPOCH;
export const created = (node) => node?.btime ?? Math.min(EPOCH, modified(node));
export const accessed = (node) => Math.max(node?.atime ?? 0, modified(node));

export function measure(user, path) {
  const total = { items: 0, size: 0, unreadable: false };
  const walk = (p) => {
    const node = lgetNode(p);
    if (node?.type !== "dir") return void (total.size += node ? fileSize(node) : 0);
    if (!canRead({ user }, p)) return void (total.unreadable = true);
    for (const c of node.children) {
      total.items++;
      walk(joinPath(p, c));
    }
  };
  walk(realPath(path));
  return total;
}

const sizeOf = ({ path, node }) => (node.type === "dir" ? measure("root", path).size : fileSize(node));

export const SORTS = {
  name: ["By Name", (a, b) => a.label.localeCompare(b.label)],
  size: ["By Size", (a, b) => sizeOf(b) - sizeOf(a)],
  type: ["By Type", (a, b) => typeOf(a)[0].localeCompare(typeOf(b)[0])],
  date: ["By Modification Date", (a, b) => modified(a.node) - modified(b.node)],
};

export function sortItems(items, sort = "name", { reverse = false, foldersFirst = false } = {}) {
  const isDir = (i) => i.node?.type === "dir";
  const compare = (a, b) => (a.node && b.node ? SORTS[sort][1](a, b) : 0) || SORTS.name[1](a, b);
  return [...items].sort((a, b) => !!b.pinned - !!a.pinned || (foldersFirst && isDir(b) - isDir(a)) || (reverse ? -1 : 1) * compare(a, b));
}

const inTerminal = (command, path, { openApp, user }) =>
  openApp("terminal", { dir: parentOf(path), command: user === "root" ? `sudo ${command}` : command });

export function terminalAt(dir, { openApp, user }) {
  openApp("terminal", user === "root" ? { command: `sudo -s && cd ${quoteArg(dir)}` } : { dir });
}

export function openInTerminal(path, system) {
  const node = getNode(path);
  const arg = quoteArg(path);
  if (isSong(path)) return inTerminal(`mpv ${arg}`, path, system);
  if (photoIndex(mediaName(path)) >= 0) return inTerminal(`nsxiv ${arg}`, path, system);
  inTerminal(node?.binary ? arg : `vim ${arg}`, path, system);
}

export function openers(path, system) {
  const { node, launcher } = describe(path);
  const root = system.user === "root";
  const open = () => openPath(path, system);
  const shell = (label, command) => ({ label, action: () => inTerminal(`${command} ${quoteArg(path)}`, path, system) });
  if (isSong(path)) return [{ label: "Music", action: open }, shell("mpv", "mpv")];
  if (photoIndex(mediaName(path)) >= 0) return [{ label: "Image Viewer", action: open }, shell("nsxiv", "nsxiv")];
  if (node?.binary) return [{ label: "Terminal", action: () => openInTerminal(path, system) }];
  const kate = { label: "Kate", action: () => system.openApp("kate", { path, root, stamp: Date.now() }) };
  return [...(launcher ? [{ label: launcher.label, action: open }] : []), kate, shell("Vim", "vim"), shell("Nano", "nano"), shell("Less", "less")];
}

export function openAsRoot(path, { openApp, user }) {
  if (hasPassword(user) && !noPasswordSudo(user)) openApp("terminal", { command: `sudo files ${quoteArg(path)}` });
  else openApp("files", { path, root: true });
}
