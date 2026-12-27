import filesystem from "../data/filesystem.js";
import { PHOTOS } from "../data/photos.js";
import { SONGS } from "../data/songs.js";
import config from "../../site.config.js";

export const bootTime = Date.now();

const STORAGE_KEY = "desktop-fs";

const FILE_PARENTS = new Set([
  "/dev", "/usr/bin", "/var/log", "/etc/init.d", "/etc/conf.d",
  "/etc/ssh", "/etc/openrc", "/root/.ssh", `/home/${config.username}/music`, `/home/${config.username}/pictures`,
]);
const DIR_NAMES = new Set(["pts", "shm", "input", "dri", "snd"]);
const BINARY_PARENTS = new Set(["/usr/bin"]);
const FILE_NAMES = new Set(["shadow", "group", "mounts", ".zsh_history", "vmlinuz-linux"]);
const MEDIA_SIZES = Object.fromEntries([...SONGS, ...PHOTOS].map((m) => [m.file.split("/").pop(), m.size ?? 0]));

function isFileName(parent, name) {
  if (DIR_NAMES.has(name) || name.endsWith(".d")) return false;
  return FILE_PARENTS.has(parent) || FILE_NAMES.has(name) || /^[^.].*\.[A-Za-z0-9]+$/.test(name);
}

function fillMissing(tree) {
  for (const [path, node] of Object.entries(tree)) {
    if (node.type !== "dir") continue;
    for (const name of node.children) {
      const child = (path === "/" ? "" : path) + "/" + name;
      if (tree[child]) continue;
      if (!isFileName(path, name)) tree[child] = { type: "dir", children: [] };
      else if (name in MEDIA_SIZES) tree[child] = { type: "file", binary: true, size: MEDIA_SIZES[name], content: "" };
      else if (BINARY_PARENTS.has(path) || /\.(img|so(\.\d+)*)$/.test(name) || name === "vmlinuz-linux")
        tree[child] = { type: "file", binary: true, size: 48000 + ((name.length * 7919) % 900000), content: "" };
      else if (path === "/etc/init.d")
        tree[child] = { type: "file", content: `#!/sbin/openrc-run\n\ndescription="${name}"\n\ndepend() {\n\tneed localmount\n}` };
      else tree[child] = { type: "file", content: "" };
    }
  }
  return tree;
}

function dropMissing(tree) {
  for (const [path, node] of Object.entries(tree)) {
    if (node.type === "dir") node.children = [...new Set(node.children)].filter((c) => tree[(path === "/" ? "" : path) + "/" + c]);
  }
  return tree;
}

function loadFs() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.version === config.version && saved.username === config.username) return dropMissing(saved.tree);
    if (saved) localStorage.removeItem("desktop-user");
  } catch {}
  return fillMissing(structuredClone(filesystem));
}

export const fs = loadFs();

const watchers = new Set();
let revision = 0;
let queued = false;

export function changed() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    revision++;
    watchers.forEach((fn) => fn());
  });
}

export const fsRevision = () => revision;

export function watchFs(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

export function saveFs() {
  changed();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: config.version, username: config.username, tree: fs }));
  } catch {}
}

export function cleanPath(p) {
  const stack = [];
  for (const part of p.split("/").filter(Boolean)) {
    if (part === "..") stack.pop();
    else if (part !== ".") stack.push(part);
  }
  return "/" + stack.join("/");
}

export const parentOf = (path) => path.substring(0, path.lastIndexOf("/")) || "/";
export const baseName = (path) => path.split("/").pop();
export const joinPath = (dir, name) => (dir === "/" ? "" : dir) + "/" + name;

export function realPath(path, depth = 0) {
  let cur = "/";
  const parts = cleanPath(path || "/").split("/").filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    cur = joinPath(cur, parts[i]);
    const node = fs[cur];
    if (node?.type === "link" && depth < 20) {
      const target = node.target.startsWith("/") ? node.target : joinPath(parentOf(cur), node.target);
      cur = realPath(target, depth + 1);
    }
  }
  return cur;
}

const rawPath = (path) => {
  const clean = cleanPath(path || "/");
  return clean === "/" ? "/" : joinPath(realPath(parentOf(clean)), baseName(clean));
};

export const getNode = (path) => fs[realPath(path)] || null;
export const lgetNode = (path) => fs[rawPath(path)] || null;
export const mediaName = (path) => getNode(path)?.source ?? baseName(realPath(path));
export const fileSize = (node) => (node.type === "dir" ? 4096 : node.type === "link" ? node.target.length : node.size ?? node.content.length);

function attach(path, node) {
  const parent = getNode(parentOf(path));
  if (!parent || parent.type !== "dir") return false;
  if (!fs[path]) parent.children.push(baseName(path));
  fs[path] = node;
  parent.mtime = Date.now();
  changed();
  return true;
}

export function addEntry(path, node) {
  path = rawPath(path);
  const now = Date.now();
  node.mtime ??= now;
  node.btime ??= fs[path]?.btime ?? now;
  return attach(path, node);
}

export function removeEntry(path) {
  path = rawPath(path);
  const parent = getNode(parentOf(path));
  if (parent) {
    parent.children = parent.children.filter((c) => c !== baseName(path));
    parent.mtime = Date.now();
  }
  for (const key of Object.keys(fs)) {
    if (key === path || key.startsWith(path + "/")) delete fs[key];
  }
  changed();
}

export function copyTree(src, dest, allowed = () => true) {
  const { mtime, btime, atime, favorite, pinned, owner, ...node } = lgetNode(src);
  if (node.binary) node.source ??= baseName(src);
  if (node.type !== "dir") return addEntry(dest, node);
  addEntry(dest, { ...node, children: [] });
  for (const c of lgetNode(src).children) {
    if (allowed(joinPath(src, c))) copyTree(joinPath(src, c), joinPath(dest, c), allowed);
  }
  return true;
}

export function moveTree(src, dest) {
  src = rawPath(src);
  dest = rawPath(dest);
  const moved = Object.keys(fs)
    .filter((key) => within(key, src))
    .map((key) => [dest + key.slice(src.length), fs[key]]);
  if (!moved.length || !attach(dest, fs[src])) return false;
  removeEntry(src);
  for (const [key, node] of moved) fs[key] = node;
  if (fs[dest].binary) fs[dest].source ??= baseName(src);
  return true;
}

export const inTrash = (path) => /\/\.local\/share\/Trash(\/|$)/.test(realPath(path));
export const isTrashed = (path) => /\/\.local\/share\/Trash\/files\/./.test(rawPath(path));

export function holdsTrash(path) {
  const top = rawPath(path);
  return inTrash(top) || Object.keys(fs).some((key) => key.startsWith(top + "/") && isTrashed(key));
}

export function writeFile(path, content, append = false) {
  const existing = getNode(path);
  if (existing?.type === "dir") return false;
  const next = append && existing ? existing.content + content : content;
  const { mode, owner, btime, favorite, pinned } = existing || {};
  const keep = JSON.parse(JSON.stringify({ mode, owner, btime, favorite, pinned }));
  return addEntry(path, { ...keep, type: "file", content: next, mtime: Date.now() });
}

const within = (path, base) => path === base || path.startsWith(base + "/");

const readTable = (path) =>
  (getNode(path)?.content || "")
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split(":"));

const writeTable = (path, rows) => {
  const node = getNode(path);
  if (node) node.content = rows.map((r) => r.join(":")).join("\n");
};

export function getUser(name) {
  const row = readTable("/etc/passwd").find((r) => r[0] === name);
  return row ? { name: row[0], uid: Number(row[2]), gid: Number(row[3]), home: row[5], shell: row[6] } : null;
}

export function groupsOf(name) {
  const user = getUser(name);
  return readTable("/etc/group")
    .filter((g) => Number(g[2]) === user?.gid || (g[3] || "").split(",").includes(name))
    .map((g) => ({ name: g[0], gid: Number(g[2]) }));
}

export const groupExists = (name) => readTable("/etc/group").some((g) => g[0] === name);

export function addUser(name, { home, shell = "/bin/bash", groups = [] }) {
  const passwd = readTable("/etc/passwd");
  const uid = Math.max(999, ...passwd.map((r) => Number(r[2])).filter((n) => n < 60000)) + 1;
  passwd.push([name, "x", String(uid), String(uid), "", home, shell]);
  writeTable("/etc/passwd", passwd);
  const shadow = readTable("/etc/shadow");
  shadow.push([name, "!", "20434", "0", "99999", "7", "", "", ""]);
  writeTable("/etc/shadow", shadow);
  const group = readTable("/etc/group").map((g) =>
    groups.includes(g[0]) ? [g[0], g[1], g[2], [...(g[3] ? g[3].split(",") : []), name].join(",")] : g
  );
  group.push([name, "x", String(uid), ""]);
  writeTable("/etc/group", group);
}

export function removeUser(name) {
  writeTable("/etc/passwd", readTable("/etc/passwd").filter((r) => r[0] !== name));
  writeTable("/etc/shadow", readTable("/etc/shadow").filter((r) => r[0] !== name));
  writeTable(
    "/etc/group",
    readTable("/etc/group")
      .filter((g) => g[0] !== name)
      .map((g) => [g[0], g[1], g[2], (g[3] || "").split(",").filter((m) => m && m !== name).join(",")])
  );
}

export function addToGroups(name, groups, replace = false) {
  const gid = getUser(name)?.gid;
  writeTable(
    "/etc/group",
    readTable("/etc/group").map((g) => {
      let members = (g[3] || "").split(",").filter(Boolean);
      if (replace && Number(g[2]) !== gid) members = members.filter((m) => m !== name);
      if (groups.includes(g[0]) && !members.includes(name)) members.push(name);
      return [g[0], g[1], g[2], members.join(",")];
    })
  );
}

export function addGroup(name) {
  const group = readTable("/etc/group");
  const gid = Math.max(999, ...group.map((g) => Number(g[2])).filter((n) => n < 60000)) + 1;
  group.push([name, "x", String(gid), ""]);
  writeTable("/etc/group", group);
}


export function setShell(name, shell) {
  writeTable("/etc/passwd", readTable("/etc/passwd").map((r) => (r[0] === name ? [...r.slice(0, 6), shell] : r)));
}

export function lockUser(name, lock) {
  writeTable(
    "/etc/shadow",
    readTable("/etc/shadow").map((r) => {
      if (r[0] !== name) return r;
      const hash = lock ? (r[1].startsWith("!") ? r[1] : "!" + r[1]) : r[1].replace(/^!/, "");
      return [r[0], hash, ...r.slice(2)];
    })
  );
}

const digest = (text) => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (const c of text) {
    const k = c.charCodeAt(0);
    h1 = Math.imul(h1 ^ k, 2654435761);
    h2 = Math.imul(h2 ^ k, 1597334677);
  }
  return ((h1 >>> 0).toString(16) + (h2 >>> 0).toString(16)).padEnd(16, "0");
};

const shadowHash = (name) => readTable("/etc/shadow").find((r) => r[0] === name)?.[1] ?? "!";

export function setPassword(name, password) {
  writeTable(
    "/etc/shadow",
    readTable("/etc/shadow").map((r) => (r[0] === name ? [r[0], `$6$salt$${digest(name + ":" + password)}`, "20434", ...r.slice(3)] : r))
  );
}

export const rootPasswordIsDefault = () => !shadowHash("root").startsWith("$6$salt$");

export const hasPassword = (name) => shadowHash(name) !== "";

export function noPasswordSudo(name) {
  const files = ["/etc/sudoers", ...(getNode("/etc/sudoers.d")?.children || []).map((c) => `/etc/sudoers.d/${c}`)];
  return files.some((f) => (getNode(f)?.content || "").split("\n").some((l) => l.trim().startsWith(name + " ") && l.includes("NOPASSWD")));
}

export const isLocked = (name) => {
  const hash = shadowHash(name);
  return hash.startsWith("!") || hash === "*";
};

export function checkPassword(name, password) {
  const hash = shadowHash(name);
  if (name === "root" && rootPasswordIsDefault()) return password === "root";
  if (hash === "") return true;
  if (hash.startsWith("$6$salt$")) return hash === `$6$salt$${digest(name + ":" + password)}`;
  if (isLocked(name)) return false;
  return password.length > 0;
}

export const homeDir = (session) => (session.user === "root" ? "/root" : getUser(session.user)?.home || `/home/${session.user}`);

const homeOwner = (path) => path.match(/^\/home\/([^/]+)/)?.[1] ?? null;

export function canRead(session, path) {
  if (session.user === "root") return true;
  path = realPath(path);
  if (within(path, "/root") || path === "/etc/shadow" || path === "/etc/sudoers" || within(path, "/etc/sudoers.d")) return false;
  const owner = homeOwner(path);
  if (!owner || owner === session.user || !getUser(owner)) return true;
  return false;
}

export function canWrite(session, path) {
  if (session.user === "root") return true;
  path = realPath(path);
  return within(path, "/tmp") || within(path, homeDir(session));
}

const SPECIAL_PERMS = {
  "/root": "drwx------",
  "/tmp": "drwxrwxrwt",
  "/etc/shadow": "-rw-------",
  "/etc/sudoers": "-r--r-----",
  "/etc/sudoers.d": "drwxr-x---",
};

const isMedia = (path) => /\.(mp3|jpe?g|png)$/.test(path);

export function permString(node, path) {
  if (node.type === "link") return "lrwxrwxrwx";
  const type = node.type === "dir" ? "d" : "-";
  if (node.mode !== undefined) return type + [6, 3, 0].map((shift) => {
    const bits = (node.mode >> shift) & 7;
    return (bits & 4 ? "r" : "-") + (bits & 2 ? "w" : "-") + (bits & 1 ? "x" : "-");
  }).join("");
  if (SPECIAL_PERMS[path]) return SPECIAL_PERMS[path];
  if (node.type === "dir") return /^\/home\/[^/]+$/.test(path) ? "drwx------" : "drwxr-xr-x";
  return node.binary && !isMedia(path) ? "-rwxr-xr-x" : "-rw-r--r--";
}

export const modeOf = (node, path) =>
  permString(node, path).slice(1).match(/.{3}/g).reduce((acc, t) => acc * 8 + (t[0] !== "-") * 4 + (t[1] !== "-") * 2 + (t[2] !== "-"), 0);

export const isExecutable = (node, path = "") => node.type === "file" && (modeOf(node, path) & 0o111) !== 0;

export function ownerOf(path) {
  const node = lgetNode(path);
  if (node?.owner) return node.owner;
  const owner = homeOwner(path);
  if (owner && getUser(owner)) return `${owner} ${owner}`;
  return "root root";
}

export function createSession() {
  let user = localStorage.getItem("desktop-user");
  if (!user || (user !== "root" && !getUser(user))) user = config.username;
  const home = user === "root" ? "/root" : getUser(user).home;
  return { cwd: getNode(home)?.type === "dir" ? home : "/", user, prevCwd: null, status: 0, aliases: {}, stack: [] };
}

export function resolvePath(session, target) {
  if (!target || target === "~") return homeDir(session);
  if (target === "-") return session.prevCwd || session.cwd;
  if (target.startsWith("/")) return cleanPath(target);
  if (target.startsWith("~/")) return cleanPath(homeDir(session) + "/" + target.slice(2));
  const tilde = target.match(/^~([a-z_][a-z0-9_-]*)(\/.*)?$/);
  if (tilde && getUser(tilde[1])) return cleanPath(getUser(tilde[1]).home + (tilde[2] || ""));
  return cleanPath(session.cwd + "/" + target);
}

export function displayPath(session, path = session.cwd) {
  const home = homeDir(session);
  return within(path, home) ? "~" + path.slice(home.length) : path;
}

export const promptLabel = (session) =>
  `[${session.user}@${config.hostname} ${displayPath(session)}]${session.user === "root" ? "#" : "$"}`;

const historyFile = (session) => `${homeDir(session)}/.zsh_history`;

export function readHistory(session) {
  return (getNode(historyFile(session))?.content || "").split("\n").filter(Boolean);
}

export function appendHistory(session, line) {
  const path = historyFile(session);
  const node = getNode(path);
  if (node) node.content = node.content ? `${node.content}\n${line}` : line;
  else if (getNode(homeDir(session))?.type === "dir") addEntry(path, { type: "file", content: line });
}
