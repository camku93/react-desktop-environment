import { useEffect, useRef, useState } from "react";
import { KeyBar } from "./Screen.jsx";

const NANO_KEYS = [
  ["^O", "Write Out", "save"],
  ["^X", "Exit", "exit"],
  ["^K", "Cut", "cut"],
  ["^U", "Paste", "paste"],
];

const VIM_KEYS = [
  ["i", "insert", "insert"],
  ["esc", "normal", "normal"],
  [":w", "write", ":w"],
  [":wq", "save & quit", ":wq"],
  [":q!", "quit", ":q!"],
];

const countLines = (text) => (text ? text.split("\n").length : 0);
const byteCount = (text) => (text ? text.length + 1 : 0);

export default function Editor({ mode, name, isNew, initial, onSave, onExit }) {
  const areaRef = useRef(null);
  const cmdRef = useRef(null);
  const saved = useRef(initial);
  const clipboard = useRef("");
  const pending = useRef("");
  const [vimMode, setVimMode] = useState("normal");
  const [command, setCommand] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [message, setMessage] = useState(() => {
    if (mode === "nano") return isNew ? "[ New File ]" : `[ Read ${countLines(initial)} line${countLines(initial) === 1 ? "" : "s"} ]`;
    return isNew ? (name ? `"${name}" [New]` : "") : `"${name}" ${countLines(initial)}L, ${byteCount(initial)}B`;
  });
  const [modified, setModified] = useState(false);

  const nano = mode === "nano";
  const area = () => areaRef.current;

  useEffect(() => {
    const el = area();
    el.focus({ preventScroll: true });
    el.setSelectionRange(0, 0);
  }, []);

  useEffect(() => {
    if (command !== null) cmdRef.current?.focus();
    else area()?.focus({ preventScroll: true });
  }, [command]);

  const write = () => {
    const error = onSave(area().value);
    if (error) {
      setMessage(error);
      return false;
    }
    saved.current = area().value;
    setModified(false);
    const text = area().value;
    const n = countLines(text);
    setMessage(nano ? `[ Wrote ${n} line${n === 1 ? "" : "s"} ]` : `"${name}" ${isNew ? "[New] " : ""}${n}L, ${byteCount(text)}B written`);
    return true;
  };

  const lineBounds = (el) => {
    const v = el.value;
    const pos = el.selectionStart;
    const start = v.lastIndexOf("\n", pos - 1) + 1;
    let end = v.indexOf("\n", pos);
    if (end < 0) end = v.length;
    return { v, pos, start, end };
  };

  const setValue = (el, value, caret) => {
    el.value = value;
    el.setSelectionRange(caret, caret);
    setModified(value !== saved.current);
  };

  const runVim = (cmd) => {
    setCommand(null);
    const c = cmd.trim();
    if (c === "w") write();
    else if (c === "q") {
      if (area().value !== saved.current) setMessage("E37: No write since last change (add ! to override)");
      else onExit();
    } else if (c === "q!") onExit();
    else if (c === "wq" || c === "x") {
      if (write()) onExit();
    } else if (/^\d+$/.test(c)) {
      const el = area();
      const lines = el.value.split("\n");
      const n = Math.min(lines.length, Math.max(1, parseInt(c)));
      const pos = lines.slice(0, n - 1).join("\n").length + (n > 1 ? 1 : 0);
      el.setSelectionRange(pos, pos);
    } else if (c) setMessage(`E492: Not an editor command: ${c}`);
  };

  const pick = (action) => {
    if (action === "save") write();
    else if (action === "exit") nanoExit();
    else if (action === "cut") nanoCut();
    else if (action === "paste") nanoPaste();
    else if (action === "insert") setVimMode("insert");
    else if (action === "normal") setVimMode("normal");
    else if (action.startsWith(":")) runVim(action.slice(1));
    area()?.focus({ preventScroll: true });
  };

  const nanoExit = () => {
    if (area().value !== saved.current) setConfirmExit(true);
    else onExit();
  };

  const nanoCut = () => {
    const el = area();
    const { v, start, end } = lineBounds(el);
    clipboard.current = v.slice(start, end + 1);
    setValue(el, v.slice(0, start) + v.slice(end + 1), start);
  };

  const nanoPaste = () => {
    const el = area();
    const { v, start } = lineBounds(el);
    setValue(el, v.slice(0, start) + clipboard.current + v.slice(start), start + clipboard.current.length);
  };

  const onNanoKey = (e) => {
    if (confirmExit) {
      e.preventDefault();
      const k = e.key.toLowerCase();
      if (k === "y") {
        if (write()) onExit();
        setConfirmExit(false);
      } else if (k === "n") onExit();
      else if (k === "escape" || (e.ctrlKey && k === "c")) setConfirmExit(false);
      return;
    }
    if (!e.ctrlKey) return;
    const k = e.key.toLowerCase();
    const actions = { o: write, s: write, x: nanoExit, k: nanoCut, u: nanoPaste };
    if (actions[k]) {
      e.preventDefault();
      actions[k]();
    }
  };

  const onVimKey = (e) => {
    const el = e.currentTarget;
    if (vimMode === "insert") {
      if (e.key === "Escape" || (e.ctrlKey && e.key === "[")) {
        e.preventDefault();
        setVimMode("normal");
        setMessage("");
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.key.length > 1 && !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) {
      if (e.key === "Escape") pending.current = "";
      return;
    }
    if (e.key.startsWith("Arrow") || ["Home", "End", "PageUp", "PageDown"].includes(e.key)) return;
    e.preventDefault();

    const { v, pos, start, end } = lineBounds(el);
    const col = pos - start;
    const seq = pending.current + e.key;
    pending.current = "";

    const moveLine = (dir) => {
      const target = dir > 0 ? end + 1 : start - 1;
      if (target < 0 || target > v.length) return;
      const ns = dir > 0 ? end + 1 : v.lastIndexOf("\n", start - 2) + 1;
      let ne = v.indexOf("\n", ns);
      if (ne < 0) ne = v.length;
      const p = Math.min(ns + col, ne);
      el.setSelectionRange(p, p);
    };

    switch (seq) {
      case "i": setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "a": el.setSelectionRange(Math.min(pos + 1, end), Math.min(pos + 1, end)); setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "A": el.setSelectionRange(end, end); setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "I": el.setSelectionRange(start, start); setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "o": setValue(el, v.slice(0, end) + "\n" + v.slice(end), end + 1); setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "O": setValue(el, v.slice(0, start) + "\n" + v.slice(start), start); setVimMode("insert"); setMessage("-- INSERT --"); break;
      case "h": el.setSelectionRange(Math.max(start, pos - 1), Math.max(start, pos - 1)); break;
      case "l": el.setSelectionRange(Math.min(end, pos + 1), Math.min(end, pos + 1)); break;
      case "j": moveLine(1); break;
      case "k": moveLine(-1); break;
      case "0": el.setSelectionRange(start, start); break;
      case "$": el.setSelectionRange(end, end); break;
      case "G": el.setSelectionRange(v.length, v.length); break;
      case "gg": el.setSelectionRange(0, 0); break;
      case "x": if (pos < end) setValue(el, v.slice(0, pos) + v.slice(pos + 1), pos); break;
      case "dd": clipboard.current = v.slice(start, end + 1); setValue(el, v.slice(0, start) + v.slice(end + 1), start); break;
      case "yy": clipboard.current = v.slice(start, end + 1) + (end === v.length ? "\n" : ""); break;
      case "p": setValue(el, v.slice(0, end + 1) + clipboard.current + v.slice(end + 1), end + 1); break;
      case ":": setCommand(""); break;
      case "g": case "d": case "y": pending.current = seq; break;
      default: break;
    }
  };

  const status = nano
    ? confirmExit
      ? "Save modified buffer?  Y Yes   N No   ^C Cancel"
      : message
    : command !== null
      ? null
      : vimMode === "insert"
        ? "-- INSERT --"
        : message;

  return (
    <div className="flex flex-col flex-1 min-h-0 font-mono text-sm">
      {nano && (
        <div className="tui-bar px-2 flex justify-between shrink-0">
          <span>GNU nano 8.0</span>
          <span>{name || "New Buffer"}</span>
          <span>{modified ? "Modified" : ""}</span>
        </div>
      )}
      <textarea
        ref={areaRef}
        defaultValue={initial}
        spellCheck={false}
        readOnly={!nano && vimMode === "normal"}
        onKeyDown={nano ? onNanoKey : onVimKey}
        onInput={(e) => setModified(e.currentTarget.value !== saved.current)}
        className={`term-scroll flex-1 min-h-0 w-full resize-none bg-transparent text-ui-300 outline-none p-1 leading-relaxed ${
          !nano && vimMode === "normal" ? "caret-accent-200" : "caret-accent-400"
        }`}
      />
      <div className="shrink-0 min-h-[1.5em] px-1 text-ui-300 flex">
        {command !== null ? (
          <>
            <span>:</span>
            <input
              ref={cmdRef}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") runVim(command);
                else if (e.key === "Escape" || (e.key === "Backspace" && !command)) setCommand(null);
              }}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="flex-1 bg-transparent outline-none text-ui-200"
            />
          </>
        ) : (
          <span className={nano ? "mx-auto" : ""}>
            {nano && status ? <span className="tui-bar px-1">{status}</span> : status}
          </span>
        )}
        {!nano && command === null && <span className="ml-auto text-ui-600">{modified ? "[+]" : ""}</span>}
      </div>
      <KeyBar keys={nano ? NANO_KEYS : VIM_KEYS} onPick={pick} />
    </div>
  );
}
