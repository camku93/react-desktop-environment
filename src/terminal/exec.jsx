import { tokenize, parse, splitList, globToRegExp } from "./parser.js";
import { getNode, resolvePath, canWrite, writeFile, parentOf } from "./shell.js";

const abortError = () => Object.assign(new Error("aborted"), { name: "AbortError" });

export function createSignal() {
  let aborted = false;
  const listeners = new Set();
  return {
    get aborted() {
      return aborted;
    },
    abort() {
      aborted = true;
      listeners.forEach((l) => l());
    },
    on(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      off();
      resolve();
    }, ms);
    const off = signal.on(() => {
      clearTimeout(timer);
      reject(abortError());
    });
  });
}

export function waitFor(promise, signal) {
  return new Promise((resolve, reject) => {
    const off = signal.on(() => reject(abortError()));
    promise.then(
      (v) => (off(), resolve(v)),
      (e) => (off(), reject(e))
    );
  });
}

function expandGlob(word, session) {
  if (!word.glob) return [word.value];
  const value = word.value;
  const slash = value.lastIndexOf("/");
  const dirPart = slash >= 0 ? value.slice(0, slash + 1) : "";
  const pattern = value.slice(slash + 1);
  if (/[*?]/.test(dirPart)) return [value];
  const dir = getNode(resolvePath(session, dirPart || "."));
  if (dir?.type !== "dir") return null;
  const re = globToRegExp(pattern);
  const matches = dir.children.filter((c) => re.test(c) && (pattern.startsWith(".") || !c.startsWith("."))).sort();
  return matches.length ? matches.map((m) => dirPart + m) : null;
}

function expandAliases(tokens, aliases, vars) {
  const out = [];
  let atStart = true;
  for (const t of tokens) {
    if (t.type === "word" && atStart && !t.glob && aliases[t.value]) {
      const { tokens: expanded = [] } = tokenize(aliases[t.value], vars);
      const [first, ...rest] = expanded;
      if (first?.type === "word" && first.value === t.value) out.push(first, ...rest);
      else out.push(...expandAliases(expanded, { ...aliases, [t.value]: undefined }, vars));
    } else out.push(t);
    atStart = t.type === "op" && t.value !== ">" && t.value !== ">>";
  }
  return out;
}

const DEV_NULL = "/dev/null";

function writeOut(env, io, target, text, append) {
  const { session } = env;
  const path = resolvePath(session, target);
  if (path === DEV_NULL) return;
  const node = getNode(path);
  if (node?.type === "dir") io.err(`zsh: is a directory: ${target}`);
  else if (getNode(parentOf(path))?.type !== "dir") io.err(`zsh: no such file or directory: ${target}`);
  else if (!canWrite(session, path)) io.err(`zsh: permission denied: ${target}`);
  else writeFile(path, text, append);
}

export async function runLine(line, env, sink = null) {
  const { session } = env;
  const split = splitList(line);
  if (split.error) return env.displayError(`zsh: ${split.error}`);

  for (const { joiner, text: segment } of split.parts) {
    if (joiner === "&&" && session.status !== 0) continue;
    if (joiner === "||" && session.status === 0) continue;

    const { tokens, error } = tokenize(segment, env.getVar);
    if (error) return env.displayError(`zsh: ${error}`);
    const parsed = parse(expandAliases(tokens, env.aliases(), env.getVar));
    if (parsed.error) return env.displayError(`zsh: ${parsed.error}`);
    const pipeline = parsed.list[0]?.pipeline || [];

    let stdin = null;
    for (let i = 0; i < pipeline.length; i++) {
      const { argv, redirect, errRedirect, input } = pipeline[i];
      const words = [];
      for (const w of argv) {
        const expanded = expandGlob(w, session);
        if (!expanded) {
          env.displayError(`zsh: no matches found: ${w.value}`);
          session.status = 1;
          return;
        }
        words.push(...expanded);
      }
      if (input) {
        const path = resolvePath(session, input);
        const node = getNode(path);
        if (!node || node.type === "dir") {
          env.displayError(`zsh: ${node ? "is a directory" : "no such file or directory"}: ${input}`);
          session.status = 1;
          continue;
        }
        stdin = path === DEV_NULL ? "" : node.content ?? "";
      }
      const last = i === pipeline.length - 1;
      const capture = !last || !!redirect || !!sink;
      const io = makeIO(env, stdin, capture, errRedirect);
      const [name, ...args] = words;

      try {
        await env.exec(name, args, io);
      } catch (e) {
        if (e.name === "AbortError") {
          session.status = 130;
          return;
        }
        io.err(`zsh: ${name}: ${e.message}`);
      }

      const text = io.buffer.length ? io.buffer.join("\n") + "\n" : "";
      if (errRedirect?.file) writeOut(env, io, errRedirect.file, io.errors.length ? io.errors.join("\n") + "\n" : "", errRedirect.append);
      if (redirect) {
        writeOut(env, io, redirect.file, text, redirect.append);
        stdin = "";
      } else if (last && sink) sink(text);
      else stdin = text;
      session.status = io.status;
    }
  }
}

function makeIO(env, stdin, capture, errRedirect = null) {
  const io = {
    stdin,
    capture,
    buffer: [],
    errors: [],
    status: 0,
    print(node, text) {
      if (capture) {
        io.buffer.push(text ?? (typeof node === "string" ? node : ""));
        return null;
      }
      return env.display(node);
    },
    out(text, className = "text-ui-300") {
      return io.print(<span className={className}>{text}</span>, text);
    },
    err(text) {
      io.status = 1;
      if (errRedirect?.merge && capture) io.buffer.push(text);
      else if (errRedirect?.file) io.errors.push(text);
      else env.displayError(text);
    },
    sleep: (ms) => sleep(ms, env.signal()),
  };
  return io;
}
