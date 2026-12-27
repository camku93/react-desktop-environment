import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import config from "../../site.config.js";
import { useSystem } from "../system.js";
import { createSession, promptLabel, homeDir, saveFs, readHistory, appendHistory, getNode, resolvePath, realPath, parentOf, baseName, canRead, isExecutable } from "./shell.js";
import { runLine, createSignal, waitFor } from "./exec.jsx";
import { quoteArg } from "./parser.js";
import { complete } from "./complete.js";
import { USAGE } from "./manual.js";
import { listProcesses, registerTerminal } from "./processes.js";
import fsCommands from "./commands/fs.jsx";
import systemCommands, { DEFAULT_ALIASES } from "./commands/system.jsx";
import appCommands from "./commands/apps.jsx";
import userCommands from "./commands/users.jsx";

const NEEDS_ROOT = /permission denied|must be superuser|unless you are root|superuser access required|operation not permitted|only root|cannot lock|may not view or modify/i;
const NO_SUDO_HINT = new Set(["su", "sudo", "exit", "logout", "sh", "bash", "zsh", "source", "."]);

const WELCOME = [
  <div className="text-ui-600">Type 'help' for available commands.</div>,
].map((node, id) => ({ id: `w${id}`, node, plain: true }));

export default function Terminal({ compact = false, initialDir, initialCommand, onClose }) {
  const system = useSystem();
  const latest = useRef({ system, onClose });
  latest.current = { system, onClose };

  const [session] = useState(() => {
    const fresh = { ...createSession(), env: {}, aliases: { ...DEFAULT_ALIASES } };
    if (initialDir && getNode(initialDir)?.type === "dir" && canRead(fresh, initialDir)) fresh.cwd = initialDir;
    return fresh;
  });
  const [lines, setLines] = useState(WELCOME);
  const [tui, setTui] = useState(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(null);
  const askingRef = useRef(null);
  const [, refresh] = useReducer((x) => x + 1, 0);

  const nextId = useRef(0);
  const history = useRef(readHistory(session));
  const historyIndex = useRef(-1);
  const draft = useRef("");
  const signal = useRef(createSignal());
  const pendingAnswer = useRef(null);
  const outputRef = useRef(null);
  const inputRef = useRef(null);
  const ranInitial = useRef(false);
  const busyRef = useRef(false);

  const display = (node) => {
    const id = nextId.current++;
    setLines((prev) => [...prev, { id, node }]);
    return id;
  };
  const displayError = (text) => display(<span className="text-red-400">{text}</span>);

  const getVar = (name) => {
    const vars = {
      HOME: homeDir(session),
      USER: session.user,
      LOGNAME: session.user,
      PWD: session.cwd,
      OLDPWD: session.prevCwd || "",
      SHELL: "/bin/zsh",
      TERM: "st-256color",
      LANG: "en_US.UTF-8",
      EDITOR: "nvim",
      HOSTNAME: config.hostname,
      PATH: "/usr/local/sbin:/usr/local/bin:/usr/bin",
      "?": String(session.status),
      "#": String(Math.max(0, (session.argv?.length || 1) - 1)),
      ...Object.fromEntries((session.argv || ["zsh"]).map((a, i) => [String(i), a])),
      ...session.env,
    };
    return vars[name];
  };

  const shellEnv = (exec) => ({
    session,
    getVar,
    aliases: () => session.aliases,
    exec,
    display,
    displayError,
    signal: () => signal.current,
  });

  const { commands, ctx } = useMemo(() => {
    const ctx = {
      session,
      compact,
      clear: () => setLines([]),
      remove: (id) => setLines((prev) => prev.filter((l) => l.id !== id)),
      ask: (opts = {}) => {
        askingRef.current = opts;
        setAsking(opts);
        return waitFor(new Promise((resolve) => (pendingAnswer.current = resolve)), signal.current).finally(() => {
          pendingAnswer.current = null;
          askingRef.current = null;
          setAsking(null);
        });
      },
      tui: (render) =>
        new Promise((resolve) => {
          const exit = () => {
            setTui(null);
            resolve();
            setTimeout(() => inputRef.current?.focus(), 0);
          };
          setTui(render(exit));
        }),
      openApp: (type, opts) => latest.current.system.openApp(type, opts),
      shutdown: () => latest.current.system.shutdown(),
      notify: (n) => latest.current.system.notify?.(n),
      closeSelf: () => latest.current.onClose?.(),
      history: () => history.current,
      clearHistory: () => {
        history.current = [];
        const node = getNode(`${homeDir(session)}/.zsh_history`);
        if (node) node.content = "";
      },
      processes: listProcesses,
      usage: (cmd) => USAGE[cmd] || `${cmd} [OPTION]...`,
      envText: () =>
        ["USER", "HOME", "PWD", "SHELL", "TERM", "LANG", "EDITOR", "PATH", ...Object.keys(session.env)]
          .filter((k, i, all) => all.indexOf(k) === i)
          .map((k) => `${k}=${getVar(k)}`)
          .join("\n"),
      getVar,
    };
    const commands = { ...fsCommands(ctx), ...systemCommands(ctx), ...appCommands(ctx), ...userCommands(ctx) };
    const lookup = (name) => (Object.hasOwn(commands, name) ? commands[name] : null);
    ctx.has = (name) => !!lookup(name);
    ctx.runScript = async (text, io, argv) => {
      const saved = session.argv;
      session.argv = argv;
      const sink = io.capture ? (out) => out && io.buffer.push(out.replace(/\n$/, "")) : null;
      try {
        for (const line of text.split("\n")) {
          if (!line.trim() || line.trim().startsWith("#")) continue;
          await runLine(line, shellEnv(ctx.exec), sink);
        }
      } finally {
        session.argv = saved;
      }
      io.status = session.status;
    };
    ctx.exec = async (name, args, io, notFound) => {
      if (name?.includes("/")) {
        const path = resolvePath(session, name);
        const node = getNode(path);
        if (!node) return (io.err(`zsh: no such file or directory: ${name}`), (io.status = 127));
        if (realPath(parentOf(path)) === "/usr/bin" && lookup(baseName(path))) return lookup(baseName(path))(args, io);
        if (node.type === "dir" || node.binary || !isExecutable(node) || !canRead(session, path)) return (io.err(`zsh: permission denied: ${name}`), (io.status = 126));
        return ctx.runScript(node.content ?? "", io, [name, ...args]);
      }
      const handler = lookup(name) || lookup(name?.toLowerCase());
      if (!handler) {
        io.err(notFound || `zsh: command not found: ${name}`);
        io.status = 127;
        return;
      }
      if (session.user === "root" || NO_SUDO_HINT.has(name)) return handler(args, io);
      let needsRoot = false;
      const err = io.err;
      io.err = (text) => {
        if (NEEDS_ROOT.test(text)) needsRoot = true;
        err(text);
      };
      try {
        await handler(args, io);
      } finally {
        io.err = err;
      }
      if (needsRoot) display(<span className="text-ui-400">{`Run it with sudo:  sudo ${[name, ...args].map(quoteArg).join(" ")}`}</span>);
    };
    return { commands, ctx };
  }, [session, compact]);

  const commandNames = useMemo(() => [...Object.keys(commands), ...Object.keys(DEFAULT_ALIASES)], [commands]);

  useEffect(() => {
    const { release } = registerTerminal(() => latest.current.onClose?.());
    return release;
  }, []);

  useEffect(() => {
    const el = outputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, tui]);

  const execute = async (line) => {
    signal.current = createSignal();
    busyRef.current = true;
    setBusy(true);
    const userBefore = session.user;
    try {
      await runLine(line, shellEnv(ctx.exec));
    } catch (e) {
      if (e.name !== "AbortError") displayError(`zsh: ${e.message}`);
    } finally {
      if (session.user !== userBefore) history.current = readHistory(session);
      saveFs();
      busyRef.current = false;
      setBusy(false);
      refresh();
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    }
  };

  const echoLine = (text, suffix = "") => (
    <div className="text-accent-400 font-mono">
      {promptLabel(session)} <span className="text-ui-200">{text}</span>
      {suffix}
    </div>
  );

  const submit = (raw) => {
    if (pendingAnswer.current) {
      const opts = askingRef.current || {};
      if (opts.prompt !== undefined) display(<div className="text-ui-300">{opts.prompt}{opts.secret ? "" : raw}</div>);
      else display(<div className="text-ui-500">{raw || "Y"}</div>);
      pendingAnswer.current(opts.raw ? raw : raw.trim().toLowerCase());
      return;
    }
    if (busyRef.current) return;
    if (!raw.trim()) return display(echoLine(""));

    let line = raw.trim();
    if (line.includes("!!")) {
      const last = history.current[history.current.length - 1];
      if (!last) {
        display(echoLine(line));
        return displayError("zsh: no previous command");
      }
      line = line.replace(/!!/g, last);
    }

    display(echoLine(line));
    if (history.current[history.current.length - 1] !== line) {
      history.current.push(line);
      appendHistory(session, line);
    }
    historyIndex.current = -1;
    execute(line);
  };

  useEffect(() => {
    if (initialCommand && !ranInitial.current) {
      ranInitial.current = true;
      execute(initialCommand);
    }
  });

  const interrupt = (input) => {
    if (busyRef.current) {
      display(<span className="text-ui-500">^C</span>);
      signal.current.abort();
    } else display(echoLine(input.value, "^C"));
    input.value = "";
  };

  const onKeyDown = (e) => {
    const input = e.currentTarget;
    const list = history.current;

    if (e.ctrlKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "c" && input.selectionStart === input.selectionEnd) {
        e.preventDefault();
        return interrupt(input);
      }
      if (k === "l") {
        e.preventDefault();
        return setLines([]);
      }
      if (k === "u") {
        e.preventDefault();
        input.value = input.value.slice(input.selectionStart);
        return input.setSelectionRange(0, 0);
      }
      if (k === "d" && !input.value && !busyRef.current) {
        e.preventDefault();
        return submit("exit");
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      if (busyRef.current) return;
      const result = complete(input.value, input.selectionStart, session, commandNames);
      if (!result) return;
      input.value = result.value;
      input.setSelectionRange(result.cursor, result.cursor);
      if (result.candidates) {
        display(
          <div className="leading-relaxed">
            {result.candidates.map((c) => (
              <span key={c} className={`inline-block min-w-[14ch] pr-2 ${c.endsWith("/") ? "text-ui-200 font-bold" : "text-ui-400"}`}>
                {c}
              </span>
            ))}
          </div>
        );
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyIndex.current === -1) draft.current = input.value;
      if (historyIndex.current < list.length - 1) {
        historyIndex.current++;
        input.value = list[list.length - 1 - historyIndex.current] || "";
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex.current > 0) {
        historyIndex.current--;
        input.value = list[list.length - 1 - historyIndex.current] || "";
      } else if (historyIndex.current === 0) {
        historyIndex.current = -1;
        input.value = draft.current;
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const value = input.value;
      input.value = "";
      submit(value);
    }
  };

  const onStop = () => {
    interrupt(inputRef.current);
    inputRef.current.focus({ preventScroll: true });
  };

  const size = "text-base";
  const shell = `flex flex-col flex-1 min-h-0 font-mono ${compact ? "h-full text-base" : ""}`;

  if (tui) return <div className={shell}>{tui}</div>;

  return (
    <div className={shell}>
      <div
        ref={outputRef}
        onMouseUp={() => {
          if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
        }}
        className={`term-output term-scroll ${size} flex-1 min-h-0 overflow-y-auto flex flex-col gap-0.5 pr-1 ${compact ? "pb-2" : "mb-2 text-ui-400 break-all"}`}
      >
        {lines.map((l) => (
          <div key={l.id} className={l.plain ? "" : "text-sm"}>
            {l.node}
          </div>
        ))}
      </div>
      <div
        className={`flex items-center gap-1 border-t border-ui-900/40 pt-2 shrink-0 cursor-text ${compact ? "pb-1" : ""}`}
        onClick={() => inputRef.current?.focus()}
      >
        <span className={`text-accent-400 whitespace-nowrap ${size}`}>{asking?.prompt !== undefined ? asking.prompt : busy && !asking ? "" : promptLabel(session)}</span>
        <input
          ref={inputRef}
          autoFocus
          onKeyDown={onKeyDown}
          type={asking?.secret ? "password" : "text"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          className={`flex-1 min-w-0 bg-transparent outline-none text-ui-300 caret-accent-400 ${size} ${compact ? "py-1" : ""}`}
        />
        {compact && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onStop}
            className="shrink-0 text-ui-500 border border-ui-800/60 px-1.5 py-0.5 text-xs active:bg-accent-900/50"
          >
            ^C
          </button>
        )}
      </div>
    </div>
  );
}
