import {
  fs, getNode, lgetNode, realPath, joinPath, parentOf, baseName, addEntry, removeEntry, copyTree, moveTree,
  canRead, canWrite, ownerOf, fileSize, resolvePath, writeFile, permString, modeOf, getUser, groupExists, holdsTrash, isTrashed,
} from "../shell.js";
import { Pre, trimEnd, flags, operands, makeReader, inputs, lines } from "./util.jsx";

const nameClass = (node) =>
  node?.type === "link" ? "text-fuchsia-300" : node?.type === "dir" ? "text-ui-200 font-bold" : node?.binary ? "text-green-400" : "text-ui-400";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const lsDate = (node) => {
  if (!node.mtime) return "Jun  6 00:00";
  const d = new Date(node.mtime);
  return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const statDate = (node) => {
  if (!node.mtime) return "2024-06-06 00:00:00.000000000 +0000";
  const d = new Date(node.mtime);
  const off = -d.getTimezoneOffset();
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}000000 ${off < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(off) / 60))}${pad(Math.abs(off) % 60)}`;
};

function applyMode(spec, current) {
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8) & 0o777;
  let mode = current;
  for (const clause of spec.split(",")) {
    const m = clause.match(/^([ugoa]*)([+=-])([rwx]*)$/);
    if (!m) return null;
    const who = m[1] && !m[1].includes("a") ? m[1] : "ugo";
    const bits = (m[3].includes("r") ? 4 : 0) | (m[3].includes("w") ? 2 : 0) | (m[3].includes("x") ? 1 : 0);
    for (const [ch, shift] of [["u", 6], ["g", 3], ["o", 0]]) {
      if (!who.includes(ch)) continue;
      if (m[2] === "+") mode |= bits << shift;
      else if (m[2] === "-") mode &= ~(bits << shift);
      else mode = (mode & ~(7 << shift)) | (bits << shift);
    }
  }
  return mode;
}

const human = (n) => {
  if (n < 1024) return String(n);
  const units = ["K", "M", "G"];
  let v = n;
  let u = -1;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return (v < 10 ? v.toFixed(1) : Math.round(v)) + units[u];
};

function countArg(args) {
  const rest = [];
  let n = 10;
  let bytes = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-n") n = parseInt(args[++i]) || 10;
    else if (args[i] === "-c") bytes = parseInt(args[++i]) || 0;
    else if (/^-\d+$/.test(args[i])) n = parseInt(args[i].slice(1));
    else rest.push(args[i]);
  }
  return { n, bytes, rest };
}

const unescape = (text) => text.replace(/\\(n|t|\\|e|0)/g, (m, c) => ({ n: "\n", t: "\t", "\\": "\\", e: "", 0: "" })[c]);

function parseSed(script) {
  const cmds = [];
  for (const raw of script.split(/;(?![^/]*\/[gip]*$)/)) {
    const part = raw.trim();
    if (!part) continue;
    const m = part.match(/^(\d+|\$|\/(?:[^/\\]|\\.)*\/)?(?:,(\d+|\$|\/(?:[^/\\]|\\.)*\/))?\s*(.*)$/s);
    const addr = m[1] ? { from: m[1], to: m[2] } : null;
    const body = m[3];
    if (body === "d" || body === "p") cmds.push({ addr, op: body });
    else if (body.startsWith("s") && body.length > 1) {
      const d = body[1];
      const pieces = [];
      let cur = "";
      for (let i = 2; i < body.length; i++) {
        if (body[i] === "\\" && body[i + 1] === d) cur += body[++i];
        else if (body[i] === d) pieces.push(cur), (cur = "");
        else cur += body[i];
      }
      pieces.push(cur);
      if (pieces.length < 3) return { error: "unterminated `s' command" };
      const [pattern, repl, opts] = pieces;
      try {
        cmds.push({ addr, op: "s", re: new RegExp(pattern, (opts.includes("g") ? "g" : "") + (opts.includes("i") || opts.includes("I") ? "i" : "")), repl, print: opts.includes("p") });
      } catch {
        return { error: "invalid regular expression" };
      }
    } else return { error: `unknown command: \`${body[0] || ""}'` };
  }
  return { cmds };
}

function compareNR(test, NR) {
  const [, op, num] = test.match(/NR\s*([<>=!]=?)\s*(\d+)/);
  const n = +num;
  return { "<": NR < n, ">": NR > n, "<=": NR <= n, ">=": NR >= n, "!=": NR !== n, "==": NR === n, "=": NR === n }[op];
}

function matchAddress(addr, line, i, total) {
  if (!addr) return true;
  const hit = (a) => (a === "$" ? i === total - 1 : a.startsWith("/") ? new RegExp(a.slice(1, -1)).test(line) : i === parseInt(a) - 1);
  if (!addr.to) return hit(addr.from);
  const start = addr.from.startsWith("/") ? null : addr.from === "$" ? total - 1 : parseInt(addr.from) - 1;
  const end = addr.to === "$" ? total - 1 : addr.to.startsWith("/") ? null : parseInt(addr.to) - 1;
  if (start !== null && end !== null) return i >= start && i <= end;
  return hit(addr.from) || (start !== null && i >= start && end === null);
}

export default function fsCommands(ctx) {
  const { session } = ctx;
  const resolve = (t) => resolvePath(session, t);
  const read = makeReader(session, resolve);
  const isRootUser = () => session.user === "root";

  const denied = (io, cmd, what, path) => {
    if (canWrite(session, path)) return false;
    io.err(`${cmd}: ${what}: Permission denied`);
    return true;
  };

  const listDir = (io, target, opts) => {
    const path = resolve(target);
    const link = lgetNode(path);
    const node = opts.long && link?.type === "link" && !target.endsWith("/") ? link : getNode(path);
    if (!node) return io.err(`ls: cannot access '${target}': No such file or directory`);
    if (!canRead(session, path)) return io.err(`ls: cannot open directory '${target}': Permission denied`);

    const entries = node.type !== "dir" || opts.self
      ? [[target, node, path]]
      : [...(opts.all ? [".", ".."] : []), ...node.children.filter((c) => opts.all || !c.startsWith("."))]
          .sort((a, b) => a.replace(/^\./, "").localeCompare(b.replace(/^\./, "")))
          .map((name) => {
            const childPath = name === "." ? path : name === ".." ? parentOf(path) : joinPath(path, name);
            return [name, name === "." || name === ".." ? getNode(childPath) : lgetNode(childPath), childPath];
          });

    if (opts.long) {
      const rows = entries.map(([name, child, childPath]) => {
        const size = opts.human ? human(fileSize(child)) : String(fileSize(child));
        const perm = permString(child, childPath);
        const shown = child.type === "link" ? `${name} -> ${child.target}` : name;
        return { name: shown, child, perm, owner: ownerOf(childPath).padEnd(11), date: lsDate(child), size: size.padStart(opts.human ? 5 : 8) };
      });
      io.print(
        <>
          {rows.map((r) => (
            <div key={r.name} className="whitespace-pre text-ui-300">
              <span className="text-ui-600">{r.perm}</span> <span className="text-ui-500">1 {r.owner}</span>
              <span className="text-ui-500">{r.size}</span> <span className="text-ui-500">{r.date}</span>{" "}
              <span className={nameClass(r.child)}>{r.name}</span>
            </div>
          ))}
        </>,
        rows.map((r) => `${r.perm} 1 ${r.owner}${r.size} ${r.date} ${r.name}`).join("\n")
      );
    } else if (entries.length) {
      io.print(
        <div className="leading-relaxed">
          {entries.map(([name, child]) => (
            <span key={name} className={`${nameClass(child)} inline-block min-w-[14ch] pr-2 whitespace-pre`}>
              {opts.one ? name + "\n" : name}
            </span>
          ))}
        </div>,
        entries.map(([name]) => name).join("\n")
      );
    }
  };

  return {
    ls(args, io) {
      const f = flags(args);
      const opts = { all: f.includes("a"), long: f.includes("l"), human: f.includes("h"), one: f.includes("1"), self: f.includes("d") };
      const targets = operands(args);
      if (!targets.length) return listDir(io, ".", opts);
      targets.forEach((t, i) => {
        if (targets.length > 1 && !opts.self && getNode(resolve(t))?.type === "dir") io.out(`${i ? "\n" : ""}${t}:`);
        listDir(io, t, opts);
      });
    },

    pwd: (args, io) => io.out(session.cwd),

    cd(args, io) {
      const target = args[0] || "~";
      const path = resolve(target);
      const node = getNode(path);
      if (!node) return io.err(`cd: no such file or directory: ${target}`);
      if (node.type !== "dir") return io.err(`cd: not a directory: ${target}`);
      if (!canRead(session, path)) return io.err(`cd: permission denied: ${target}`);
      session.prevCwd = session.cwd;
      session.cwd = path;
      if (target === "-") io.out(path, "text-ui-400");
    },

    cat(args, io) {
      for (const src of inputs("cat", operands(args), io, read)) {
        if (src.text) io.print(<div className="whitespace-pre-wrap text-ui-300">{trimEnd(src.text)}</div>, trimEnd(src.text));
      }
    },

    head(args, io) {
      const { n, bytes, rest } = countArg(args);
      for (const src of inputs("head", rest, io, read)) io.out(bytes !== null ? src.text.slice(0, bytes) : lines(src.text).slice(0, n).join("\n"));
    },

    tail(args, io) {
      const { n, bytes, rest } = countArg(args);
      for (const src of inputs("tail", rest, io, read)) io.out(bytes !== null ? src.text.slice(-bytes) : lines(src.text).slice(-n).join("\n"));
    },

    wc(args, io) {
      const f = flags(args);
      const pick = f ? ["l", "w", "c"].filter((k) => f.includes(k)) : ["l", "w", "c"];
      for (const src of inputs("wc", operands(args), io, read)) {
        const counts = {
          l: (src.text.match(/\n/g) || []).length + (src.text && !src.text.endsWith("\n") ? 1 : 0),
          w: src.text.split(/\s+/).filter(Boolean).length,
          c: src.text.length,
        };
        io.out([...pick.map((k) => String(counts[k]).padStart(pick.length > 1 ? 4 : 0)), src.name === "-" ? "" : src.name].join(" ").trim());
      }
    },

    grep(args, io) {
      const f = flags(args);
      const [pattern, ...files] = operands(args);
      if (pattern === undefined) return io.err("usage: grep [-icnv] PATTERN [FILE...]");
      let re;
      try {
        re = new RegExp(pattern, f.includes("i") ? "i" : "");
      } catch {
        return io.err(`grep: invalid regular expression: ${pattern}`);
      }
      const sources = inputs("grep", files, io, read);
      let found = false;
      for (const src of sources) {
        const prefix = sources.length > 1 ? `${src.name}:` : "";
        const hits = lines(src.text)
          .map((line, i) => ({ line, n: i + 1 }))
          .filter(({ line }) => re.test(line) !== f.includes("v"));
        if (hits.length) found = true;
        if (f.includes("c")) {
          io.out(prefix + hits.length);
          continue;
        }
        for (const { line, n } of hits) {
          const lead = prefix + (f.includes("n") ? `${n}:` : "");
          const m = f.includes("v") ? null : line.match(re);
          io.print(
            <div className="text-ui-300">
              {lead && <span className="text-ui-500">{lead}</span>}
              {m ? (
                <>
                  {line.slice(0, m.index)}
                  <span className="text-red-400 font-bold">{m[0]}</span>
                  {line.slice(m.index + m[0].length)}
                </>
              ) : (
                line
              )}
            </div>,
            lead + line
          );
        }
      }
      if (!found) io.status = 1;
    },

    find(args, io) {
      const nameIdx = args.indexOf("-name");
      const typeIdx = args.indexOf("-type");
      const dir = args[0] && !args[0].startsWith("-") ? args[0] : ".";
      const nameRe = nameIdx >= 0 ? new RegExp("^" + args[nameIdx + 1].replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$") : null;
      const type = typeIdx >= 0 ? args[typeIdx + 1] : null;
      const root = resolve(dir);
      if (!getNode(root)) return io.err(`find: '${dir}': No such file or directory`);
      const results = [];
      const walk = (path, shown, top = false) => {
        const node = top ? getNode(path) : lgetNode(path);
        if (!node) return;
        const kind = node.type === "dir" ? "d" : node.type === "link" ? "l" : "f";
        const ok = (!nameRe || nameRe.test(baseName(path) || "/")) && (!type || type === kind);
        if (ok) results.push(shown);
        if (node.type !== "dir") return;
        if (!canRead(session, path)) return io.err(`find: '${shown}': Permission denied`);
        for (const c of node.children) walk(joinPath(path, c), shown === "/" ? `/${c}` : `${shown}/${c}`);
      };
      walk(root, dir, true);
      if (results.length) io.out(results.join("\n"));
    },

    tree(args, io) {
      const all = flags(args).includes("a");
      const li = args.indexOf("-L");
      const maxDepth = li >= 0 ? parseInt(args[li + 1], 10) || 1 : Infinity;
      const target = operands(li >= 0 ? args.filter((_, i) => i !== li && i !== li + 1) : args)[0] || ".";
      const root = resolve(target);
      if (getNode(root)?.type !== "dir") return io.err(`${target} [error opening dir]`);
      let dirs = 0;
      let files = 0;
      const rows = [{ prefix: "", name: target, node: getNode(root) }];
      const walk = (path, prefix, depth = 1) => {
        if (!canRead(session, path) || depth > maxDepth) return;
        const kids = getNode(path).children.filter((c) => all || !c.startsWith(".")).sort();
        kids.forEach((name, i) => {
          const last = i === kids.length - 1;
          const childPath = joinPath(path, name);
          const node = lgetNode(childPath);
          if (!node) return;
          rows.push({ prefix: prefix + (last ? "└── " : "├── "), name: node.type === "link" ? `${name} -> ${node.target}` : name, node });
          if (node.type === "dir") {
            dirs++;
            walk(childPath, prefix + (last ? "    " : "│   "), depth + 1);
          } else files++;
        });
      };
      walk(root, "");
      const summary = `\n${dirs} director${dirs === 1 ? "y" : "ies"}, ${files} file${files === 1 ? "" : "s"}`;
      io.print(
        <div className="whitespace-pre text-ui-300">
          {rows.map((r, i) => (
            <div key={i}>
              <span className="text-ui-600">{r.prefix}</span>
              <span className={nameClass(r.node)}>{r.name}</span>
            </div>
          ))}
          <div>{summary}</div>
        </div>,
        rows.map((r) => r.prefix + r.name).join("\n") + "\n" + summary
      );
    },

    mkdir(args, io) {
      const parents = flags(args).includes("p");
      const targets = operands(args);
      if (!targets.length) return io.err("mkdir: missing operand");
      for (const arg of targets) {
        const path = resolve(arg);
        if (getNode(path)) {
          if (!parents) io.err(`mkdir: cannot create directory '${arg}': File exists`);
          continue;
        }
        if (denied(io, "mkdir", `cannot create directory '${arg}'`, path)) continue;
        if (parents) {
          let cur = "";
          for (const part of path.split("/").filter(Boolean)) {
            cur += "/" + part;
            if (!getNode(cur)) addEntry(cur, { type: "dir", children: [] });
          }
        } else if (getNode(parentOf(path))?.type !== "dir") {
          io.err(`mkdir: cannot create directory '${arg}': No such file or directory`);
        } else addEntry(path, { type: "dir", children: [] });
      }
    },

    rmdir(args, io) {
      for (const arg of operands(args)) {
        const path = resolve(arg);
        const node = getNode(path);
        if (!node) io.err(`rmdir: failed to remove '${arg}': No such file or directory`);
        else if (node.type !== "dir") io.err(`rmdir: failed to remove '${arg}': Not a directory`);
        else if (node.children.length) io.err(`rmdir: failed to remove '${arg}': Directory not empty`);
        else if (!denied(io, "rmdir", `failed to remove '${arg}'`, path)) removeEntry(path);
      }
    },

    touch(args, io) {
      if (!operands(args).length) return io.err("touch: missing file operand");
      for (const arg of operands(args)) {
        const path = resolve(arg);
        if (getNode(path)) {
          if (!denied(io, "touch", `cannot touch '${arg}'`, path)) getNode(path).mtime = Date.now();
          continue;
        }
        if (denied(io, "touch", `cannot touch '${arg}'`, path)) continue;
        if (!addEntry(path, { type: "file", content: "", mtime: Date.now() })) io.err(`touch: cannot touch '${arg}': No such file or directory`);
      }
    },

    rm(args, io) {
      const f = flags(args);
      const recursive = /[rR]/.test(f);
      const force = f.includes("f");
      const targets = operands(args);
      if (!targets.length) return io.err("rm: missing operand");
      for (const arg of targets) {
        const path = resolve(arg);
        const node = lgetNode(path);
        if (path === "/") {
          io.err("rm: it is dangerous to operate recursively on '/'");
          io.err("rm: use --no-preserve-root to override this failsafe");
          continue;
        }
        if (!node) {
          if (!force) io.err(`rm: cannot remove '${arg}': No such file or directory`);
          continue;
        }
        if (node.type === "dir" && !recursive) {
          io.err(`rm: cannot remove '${arg}': Is a directory`);
          continue;
        }
        if (holdsTrash(path)) {
          io.err(`rm: cannot remove '${arg}': The trash can't be emptied`);
          continue;
        }
        if (!denied(io, "rm", `cannot remove '${arg}'`, path)) removeEntry(path);
      }
    },

    cp(args, io) {
      const recursive = /[rRa]/.test(flags(args));
      const ops = operands(args);
      if (ops.length < 2) return io.err(ops.length ? `cp: missing destination file operand after '${ops[0]}'` : "cp: missing file operand");
      const destArg = ops.pop();
      const destBase = resolve(destArg);
      const destIsDir = getNode(destBase)?.type === "dir";
      if (ops.length > 1 && !destIsDir) return io.err(`cp: target '${destArg}' is not a directory`);
      for (const arg of ops) {
        const src = resolve(arg);
        const node = getNode(src);
        if (!node) {
          io.err(`cp: cannot stat '${arg}': No such file or directory`);
          continue;
        }
        if (!canRead(session, src)) {
          io.err(`cp: cannot open '${arg}' for reading: Permission denied`);
          continue;
        }
        if (node.type === "dir" && !recursive) {
          io.err(`cp: -r not specified; omitting directory '${arg}'`);
          continue;
        }
        const dest = destIsDir ? joinPath(destBase, baseName(src)) : destBase;
        if (dest === src || dest.startsWith(src + "/")) {
          io.err(`cp: cannot copy '${arg}' into itself`);
          continue;
        }
        if (denied(io, "cp", `cannot create regular file '${destArg}'`, dest)) continue;
        if (!getNode(parentOf(dest))) io.err(`cp: cannot create regular file '${destArg}': No such file or directory`);
        else copyTree(src, dest);
      }
    },

    mv(args, io) {
      const ops = operands(args);
      if (ops.length < 2) return io.err(ops.length ? `mv: missing destination file operand after '${ops[0]}'` : "mv: missing file operand");
      const destArg = ops.pop();
      const destBase = resolve(destArg);
      const destIsDir = getNode(destBase)?.type === "dir";
      if (ops.length > 1 && !destIsDir) return io.err(`mv: target '${destArg}' is not a directory`);
      for (const arg of ops) {
        const src = resolve(arg);
        if (!getNode(src)) {
          io.err(`mv: cannot stat '${arg}': No such file or directory`);
          continue;
        }
        const dest = destIsDir ? joinPath(destBase, baseName(src)) : destBase;
        if (dest === src) continue;
        if (holdsTrash(src) && !isTrashed(src)) {
          io.err(`mv: cannot move '${arg}': The trash is in use`);
          continue;
        }
        if (dest.startsWith(src + "/")) {
          io.err(`mv: cannot move '${arg}' to a subdirectory of itself`);
          continue;
        }
        if (denied(io, "mv", `cannot move '${arg}'`, src) || denied(io, "mv", `cannot move '${arg}' to '${destArg}'`, dest)) continue;
        if (!getNode(parentOf(dest))) io.err(`mv: cannot move '${arg}' to '${destArg}': No such file or directory`);
        else {
          if (getNode(dest)) removeEntry(dest);
          moveTree(src, dest);
          if (session.cwd === src || session.cwd.startsWith(src + "/")) session.cwd = dest + session.cwd.slice(src.length);
        }
      }
    },

    chmod(args, io) {
      const ops = args.filter((x) => x !== "-R");
      if (ops.length < 2) return io.err("chmod: missing operand");
      const [spec, ...targets] = ops;
      for (const arg of targets) {
        const path = resolve(arg);
        const node = getNode(path);
        if (!node) {
          io.err(`chmod: cannot access '${arg}': No such file or directory`);
          continue;
        }
        if (!isRootUser() && ownerOf(path).split(" ")[0] !== session.user) {
          io.err(`chmod: changing permissions of '${arg}': Operation not permitted`);
          continue;
        }
        const mode = applyMode(spec, modeOf(node, realPath(path)));
        if (mode === null) return io.err(`chmod: invalid mode: '${spec}'`);
        node.mode = mode;
      }
    },

    chown(args, io) {
      const ops = args.filter((x) => x !== "-R");
      if (ops.length < 2) return io.err("chown: missing operand");
      const [spec, ...targets] = ops;
      const [user, group] = spec.split(/[:.]/);
      if (user && user !== "root" && !getUser(user)) return io.err(`chown: invalid user: '${spec}'`);
      if (group && group !== "root" && !groupExists(group)) return io.err(`chown: invalid group: '${spec}'`);
      for (const arg of targets) {
        const path = resolve(arg);
        const node = getNode(path);
        if (!node) io.err(`chown: cannot access '${arg}': No such file or directory`);
        else if (!isRootUser()) io.err(`chown: changing ownership of '${arg}': Operation not permitted`);
        else {
          const [oldUser, oldGroup] = ownerOf(path).split(" ");
          node.owner = `${user || oldUser} ${group ?? (spec.includes(":") ? user : oldGroup)}`;
        }
      }
    },

    file(args, io) {
      for (const arg of operands(args)) {
        const path = resolve(arg);
        const link = lgetNode(path);
        const node = getNode(path);
        if (link?.type === "link") io.out(`${arg}: symbolic link to ${link.target}`);
        else if (!node) io.out(`${arg}: cannot open \`${arg}' (No such file or directory)`);
        else if (node.type === "dir") io.out(`${arg}: directory`);
        else if (/\.jpe?g$/i.test(arg)) io.out(`${arg}: JPEG image data, JFIF standard 1.01, resolution (DPI), density 72x72, segment length 16, baseline, precision 8, components 3`);
        else if (/\.mp3$/.test(arg)) io.out(`${arg}: Audio file with ID3 version 2.4.0, MPEG ADTS, layer III, v1, 320 kbps, 44.1 kHz, JntStereo`);
        else if (node.binary) io.out(`${arg}: ELF 64-bit LSB pie executable, x86-64, dynamically linked, stripped`);
        else if (!node.content) io.out(`${arg}: empty`);
        else io.out(`${arg}: ${node.content.startsWith("#!") ? "a shell script, " : ""}ASCII text`);
      }
    },

    du(args, io) {
      const target = operands(args)[0] || ".";
      const root = resolve(target);
      if (!getNode(root)) return io.err(`du: cannot access '${target}': No such file or directory`);
      const total = Object.entries(fs)
        .filter(([p]) => p === root || p.startsWith(root === "/" ? "/" : root + "/"))
        .reduce((sum, [, n]) => sum + fileSize(n), 0);
      io.out(`${flags(args).includes("h") ? human(total) : Math.ceil(total / 1024)}\t${target}`);
    },

    echo(args, io) {
      let i = 0;
      let escapes = false;
      while (/^-[neE]+$/.test(args[i] ?? "")) escapes = args[i++].includes("e") || escapes;
      const text = args.slice(i).join(" ");
      io.out(escapes ? unescape(text) : text);
    },

    printf(args, io) {
      if (!args.length) return io.err("printf: usage: printf format [arguments]");
      const [format, ...values] = args;
      let out = "";
      let n = 0;
      do {
        out += unescape(format).replace(/%(-?\d*)(?:\.(\d+))?([sdfx%])/g, (m, width, prec, type) => {
          if (type === "%") return "%";
          const v = values[n++] ?? "";
          let str = type === "d" ? String(parseInt(v) || 0) : type === "f" ? (parseFloat(v) || 0).toFixed(prec ?? 6) : type === "x" ? (parseInt(v) || 0).toString(16) : v;
          if (type === "s" && prec) str = str.slice(0, +prec);
          const w = Math.abs(parseInt(width) || 0);
          return width.startsWith("-") ? str.padEnd(w) : str.padStart(w);
        });
      } while (n > 0 && n < values.length);
      io.out(out.replace(/\n$/, ""));
    },

    sed(args, io) {
      const quiet = args.includes("-n");
      const inPlace = args.includes("-i");
      const rest = args.filter((a) => !["-n", "-i", "-e", "-E", "-r"].includes(a));
      const script = rest.shift();
      if (!script) return io.err("Usage: sed [-n] [-i] SCRIPT [FILE]...");
      const program = parseSed(script);
      if (program.error) return io.err(`sed: -e expression #1, char ${script.length}: ${program.error}`);
      const run = (text) => {
        const all = lines(text);
        const out = [];
        all.forEach((line, i) => {
          let deleted = false;
          for (const cmd of program.cmds) {
            if (!matchAddress(cmd.addr, line, i, all.length)) continue;
            if (cmd.op === "d") deleted = true;
            else if (cmd.op === "p") out.push(line);
            else if (cmd.op === "s") {
              const next = line.replace(cmd.re, cmd.repl.replace(/\\(\d)/g, "$$$1").replace(/(^|[^\\])&/g, "$1$$&"));
              const changed = next !== line;
              line = next;
              if (changed && cmd.print) out.push(line);
            }
            if (deleted) break;
          }
          if (!deleted && !quiet) out.push(line);
        });
        return out;
      };
      if (inPlace) {
        for (const f of rest) {
          const path = resolve(f);
          const text = read("sed", f, io);
          if (text === null) continue;
          if (denied(io, "sed", `couldn't edit ${f}`, path)) continue;
          writeFile(path, run(text).join("\n") + "\n");
        }
        return;
      }
      for (const src of inputs("sed", rest, io, read)) {
        const out = run(src.text);
        if (out.length) io.out(out.join("\n"));
      }
    },

    awk(args, io) {
      let sep = null;
      const rest = [];
      for (let i = 0; i < args.length; i++) {
        if (args[i] === "-F") sep = args[++i];
        else if (args[i].startsWith("-F")) sep = args[i].slice(2);
        else rest.push(args[i]);
      }
      const program = rest.shift();
      if (!program) return io.err("usage: awk [-F fs] 'program' [file ...]");
      const m = program.trim().match(/^(?:\/(.*?)\/|(NR\s*[<>=!]=?\s*\d+))?\s*(?:\{\s*(.*?)\s*\})?$/);
      if (!m) return io.err(`awk: syntax error in program: ${program}`);
      const [, pattern, nrTest, body = "print"] = m;
      const re = pattern ? new RegExp(pattern) : null;
      const statements = body.split(";").map((x) => x.trim()).filter(Boolean);
      for (const src of inputs("awk", rest, io, read)) {
        const out = [];
        lines(src.text).forEach((line, i) => {
          const NR = i + 1;
          if (re && !re.test(line)) return;
          if (nrTest && !compareNR(nrTest, NR)) return;
          const fields = sep ? line.split(sep === " " ? /\s+/ : sep) : line.trim().split(/\s+/);
          const value = (expr) =>
            expr
              .split(/\s*,\s*/)
              .map((part) =>
                part.replace(/"([^"]*)"|\$(NF|\d+)|\bNF\b|\bNR\b|\s+/g, (tok, str, field) =>
                  str !== undefined ? str : field === "NF" ? fields[fields.length - 1] ?? "" : field ? (field === "0" ? line : fields[+field - 1] ?? "") : tok === "NF" ? String(fields.length) : tok === "NR" ? String(NR) : ""
                )
              )
              .join(" ");
          for (const st of statements) {
            const pm = st.match(/^print\s*(.*)$/);
            if (!pm) return io.err(`awk: unsupported statement: ${st}`);
            out.push(pm[1] ? value(pm[1]) : line);
          }
        });
        if (out.length) io.out(out.join("\n"));
      }
    },

    cut(args, io) {
      let delim = "\t";
      let fieldSpec = null;
      let charSpec = null;
      const rest = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === "-d") delim = args[++i];
        else if (a.startsWith("-d")) delim = a.slice(2);
        else if (a === "-f") fieldSpec = args[++i];
        else if (a.startsWith("-f")) fieldSpec = a.slice(2);
        else if (a === "-c") charSpec = args[++i];
        else if (a.startsWith("-c")) charSpec = a.slice(2);
        else rest.push(a);
      }
      if (!fieldSpec && !charSpec) return io.err("cut: you must specify a list of bytes, characters, or fields");
      const picks = (spec, max) => {
        const set = [];
        for (const part of spec.split(",")) {
          const [a, b] = part.split("-");
          const from = parseInt(a) || 1;
          const to = part.includes("-") ? parseInt(b) || max : from;
          for (let n = from; n <= Math.min(to, max); n++) set.push(n);
        }
        return set;
      };
      for (const src of inputs("cut", rest, io, read)) {
        const out = lines(src.text).map((line) => {
          if (charSpec) return picks(charSpec, line.length).map((n) => line[n - 1]).join("");
          if (!line.includes(delim)) return line;
          const fields = line.split(delim);
          return picks(fieldSpec, fields.length).map((n) => fields[n - 1]).join(delim);
        });
        if (out.length) io.out(out.join("\n"));
      }
    },

    tr(args, io) {
      const del = args[0] === "-d";
      const [from, to = ""] = del ? args.slice(1) : args;
      if (!from) return io.err("tr: missing operand");
      const expand = (set) =>
        unescape(set)
          .replace(/\[:upper:\]/g, "A-Z")
          .replace(/\[:lower:\]/g, "a-z")
          .replace(/\[:digit:\]/g, "0-9")
          .replace(/(.)-(.)/g, (m, a, b) => Array.from({ length: Math.max(0, b.charCodeAt(0) - a.charCodeAt(0) + 1) }, (_, i) => String.fromCharCode(a.charCodeAt(0) + i)).join(""));
      const a = expand(from);
      const b = expand(to);
      const text = (io.stdin ?? "").replace(/\n$/, "");
      const out = [...text].map((c) => {
        const i = a.indexOf(c);
        if (i < 0) return c;
        return del ? "" : b[Math.min(i, b.length - 1)] ?? c;
      });
      io.out(out.join(""));
    },

    rev(args, io) {
      for (const src of inputs("rev", operands(args), io, read)) io.out(lines(src.text).map((l) => [...l].reverse().join("")).join("\n"));
    },

    nl(args, io) {
      for (const src of inputs("nl", operands(args), io, read)) {
        let n = 0;
        io.out(lines(src.text).map((l) => (l ? `${String(++n).padStart(6)}\t${l}` : "")).join("\n"));
      }
    },

    seq(args, io) {
      const nums = args.map(Number);
      if (!args.length || nums.some(isNaN)) return io.err("seq: missing operand");
      const [first, step, last] = nums.length === 1 ? [1, 1, nums[0]] : nums.length === 2 ? [nums[0], 1, nums[1]] : nums;
      if (!step) return io.err("seq: invalid Zero increment value: '0'");
      const out = [];
      for (let v = first; step > 0 ? v <= last : v >= last; v += step) {
        out.push(String(v));
        if (out.length > 10000) break;
      }
      if (out.length) io.out(out.join("\n"));
    },

    sort(args, io) {
      const f = flags(args);
      for (const src of inputs("sort", operands(args), io, read)) {
        let list = lines(src.text).sort((a, b) => (f.includes("n") ? parseFloat(a) - parseFloat(b) : a.localeCompare(b)));
        if (f.includes("r")) list.reverse();
        if (f.includes("u")) list = [...new Set(list)];
        if (list.length) io.out(list.join("\n"));
      }
    },

    uniq(args, io) {
      const count = flags(args).includes("c");
      for (const src of inputs("uniq", operands(args), io, read)) {
        const groups = [];
        for (const line of lines(src.text)) {
          const last = groups[groups.length - 1];
          if (last && last.line === line) last.n++;
          else groups.push({ line, n: 1 });
        }
        if (groups.length) io.out(groups.map((g) => (count ? `${String(g.n).padStart(7)} ${g.line}` : g.line)).join("\n"));
      }
    },

    tee(args, io) {
      const append = flags(args).includes("a");
      const text = io.stdin ?? "";
      for (const arg of operands(args)) {
        const path = resolve(arg);
        if (denied(io, "tee", arg, path)) continue;
        if (!writeFile(path, text, append)) io.err(`tee: ${arg}: No such file or directory`);
      }
      if (text) io.out(trimEnd(text));
    },

    stat(args, io) {
      for (const arg of operands(args)) {
        const path = resolve(arg);
        const node = getNode(path);
        if (!node) {
          io.err(`stat: cannot statx '${arg}': No such file or directory`);
          continue;
        }
        const perm = permString(node, realPath(path));
        const octal = modeOf(node, realPath(path)).toString(8).padStart(4, "0");
        const kind = node.type === "dir" ? "directory" : node.content || node.binary ? "regular file" : "regular empty file";
        const text = `  File: ${arg}\n  Size: ${fileSize(node)}\t\t${kind}\nAccess: (${octal}/${perm})  Uid/Gid: ${ownerOf(path).replace(" ", " / ")}\nModify: ${statDate(node)}`;
        io.print(<Pre>{text}</Pre>, text);
      }
    },

    realpath: (args, io) => operands(args).forEach((a) => io.out(realPath(resolve(a)))),

    readlink(args, io) {
      const follow = flags(args).includes("f");
      for (const a of operands(args)) {
        const link = lgetNode(resolve(a));
        if (follow) io.out(realPath(resolve(a)));
        else if (link?.type === "link") io.out(link.target);
        else io.status = 1;
      }
    },

    ln(args, io) {
      const symbolic = flags(args).includes("s");
      const [target, name] = operands(args);
      if (!target) return io.err("ln: missing file operand");
      if (!symbolic) return io.err("ln: hard links are not supported here, use ln -s");
      let dest = resolve(name || baseName(target));
      if (getNode(dest)?.type === "dir") dest = joinPath(dest, baseName(target));
      if (!canWrite(session, parentOf(dest))) return io.err(`ln: failed to create symbolic link '${name || baseName(target)}': Permission denied`);
      if (lgetNode(dest)) return io.err(`ln: failed to create symbolic link '${name || baseName(target)}': File exists`);
      addEntry(dest, { type: "link", target });
    },
    basename: (args, io) => args[0] && io.out(baseName(args[0].replace(/\/$/, ""))),
    dirname: (args, io) => args[0] && io.out(parentOf(args[0].replace(/\/$/, "")) || "."),
  };
}
