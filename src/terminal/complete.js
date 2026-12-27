import { getNode, resolvePath, canRead } from "./shell.js";
import { quoteArg } from "./parser.js";

const commonPrefix = (list) =>
  list.reduce((prefix, s) => {
    let i = 0;
    while (i < prefix.length && prefix[i] === s[i]) i++;
    return prefix.slice(0, i);
  });

export function complete(value, cursor, session, commandNames) {
  const before = value.slice(0, cursor);
  const after = value.slice(cursor);
  let i = before.length;
  while (i > 0 && !(/[\s|;&<>]/.test(before[i - 1]) && before[i - 2] !== "\\")) i--;
  const lead = before.slice(0, i);
  const word = before.slice(i).replace(/\\(.)/g, "$1");
  const isCommand = /(^|[|;&])\s*$/.test(lead);

  let candidates;
  let labels;
  if (isCommand && !word.includes("/")) {
    candidates = commandNames.filter((c) => c.startsWith(word)).sort();
    labels = candidates;
  } else {
    const slash = word.lastIndexOf("/");
    const dirPart = word.slice(0, slash + 1);
    const base = word.slice(slash + 1);
    const dirPath = dirPart ? resolvePath(session, dirPart) : session.cwd;
    const dir = getNode(dirPath);
    if (dir?.type !== "dir" || !canRead(session, dirPath)) return null;
    const names = dir.children
      .filter((c) => c.startsWith(base) && (base.startsWith(".") || !c.startsWith(".")))
      .sort();
    labels = names.map((n) => (getNode((dirPath === "/" ? "" : dirPath) + "/" + n)?.type === "dir" ? n + "/" : n));
    candidates = labels.map((l) => dirPart + l);
  }

  if (!candidates.length) return null;
  const apply = (text, done) => {
    const insert = quoteArg(text) + (done && !text.endsWith("/") ? " " : "");
    return { value: lead + insert + after, cursor: lead.length + insert.length };
  };
  if (candidates.length === 1) return apply(candidates[0], true);
  const prefix = commonPrefix(candidates);
  if (prefix.length > word.length) return apply(prefix, false);
  return { value, cursor, candidates: labels };
}
