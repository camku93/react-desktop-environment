import { getNode, canRead } from "../shell.js";

export const Out = ({ children, className = "text-ui-300" }) => <span className={className}>{children}</span>;
export const Pre = ({ children }) => <div className="text-ui-300 whitespace-pre">{children}</div>;

export const flags = (args) => args.filter((a) => /^-[^-]/.test(a)).join("").replace(/-/g, "");
export const operands = (args) => args.filter((a) => !a.startsWith("-") || a === "-");
export const trimEnd = (text) => text.replace(/\n$/, "");

export function junk(name) {
  const head = /\.mp3$/.test(name) ? "ID3\u0004\u0000\u0000\u0000\u0000#TSSE" : "\u007fELF\u0002\u0001\u0001";
  let seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  let body = "";
  for (let i = 0; i < 120; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    body += String.fromCharCode(0x21 + (seed % 90));
  }
  return head + body;
}

export function makeReader(session, resolve) {
  return function read(name, arg, io) {
    const path = resolve(arg);
    const node = getNode(path);
    if (!node) return io.err(`${name}: ${arg}: No such file or directory`), null;
    if (!canRead(session, path)) return io.err(`${name}: ${arg}: Permission denied`), null;
    if (node.type === "dir") return io.err(`${name}: ${arg}: Is a directory`), null;
    return node.binary ? junk(path) : node.content;
  };
}

export function inputs(name, files, io, read) {
  if (!files.length) {
    if (io.stdin === null) return io.err(`${name}: missing operand`), [];
    return [{ name: "-", text: io.stdin }];
  }
  return files
    .map((f) => (f === "-" ? { name: "-", text: io.stdin ?? "" } : { name: f, text: read(name, f, io) }))
    .filter((s) => s.text !== null);
}

export const lines = (text) => {
  const list = text.split("\n");
  if (list.length > 1 && list[list.length - 1] === "") list.pop();
  return list;
};
