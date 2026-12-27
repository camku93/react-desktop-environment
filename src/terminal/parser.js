const OPERATORS = ["&&", "||", "2>&1", "2>>", "2>", ">>", "|", ">", "<", ";"];

export function tokenize(line, vars) {
  const tokens = [];
  let word = null;
  let glob = false;
  let i = 0;

  const add = (text) => (word = (word ?? "") + text);
  const flush = () => {
    if (word !== null) tokens.push({ type: "word", value: word, glob });
    word = null;
    glob = false;
  };
  const readVar = () => {
    const m = line.slice(i + 1).match(/^(\?|#|[0-9]|[A-Za-z_][A-Za-z0-9_]*|\{[A-Za-z_][A-Za-z0-9_]*\})/);
    if (!m) {
      i++;
      return "$";
    }
    i += m[0].length + 1;
    return vars(m[0].replace(/[{}]/g, "")) ?? "";
  };

  while (i < line.length) {
    const c = line[i];

    if (/\s/.test(c)) {
      flush();
      i++;
    } else if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end < 0) return { error: "unmatched '" };
      add(line.slice(i + 1, end));
      i = end + 1;
    } else if (c === '"') {
      let j = i + 1;
      let text = "";
      while (j < line.length && line[j] !== '"') {
        if (line[j] === "\\" && /["\\$`]/.test(line[j + 1] ?? "")) {
          text += line[j + 1];
          j += 2;
        } else if (line[j] === "$") {
          i = j;
          text += readVar();
          j = i;
        } else text += line[j++];
      }
      if (j >= line.length) return { error: 'unmatched "' };
      add(text);
      i = j + 1;
    } else if (c === "\\") {
      add(line[i + 1] ?? "");
      i += 2;
    } else if (c === "$") {
      add(readVar());
    } else {
      const op = OPERATORS.find((o) => line.startsWith(o, i) && (o[0] !== "2" || word === null));
      if (op) {
        flush();
        tokens.push({ type: "op", value: op });
        i += op.length;
      } else {
        if (c === "*" || c === "?") glob = true;
        add(c);
        i++;
      }
    }
  }
  flush();
  return { tokens };
}

export function parse(tokens) {
  const list = [];
  let pipeline = [];
  let command = { argv: [], redirect: null };
  let joiner = null;

  const endCommand = () => {
    if (!command.argv.length) return false;
    pipeline.push(command);
    command = { argv: [], redirect: null };
    return true;
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === "word") {
      command.argv.push(t);
    } else if (t.value === "2>&1") {
      command.errRedirect = { merge: true };
    } else if ([">", ">>", "2>", "2>>", "<"].includes(t.value)) {
      const target = tokens[++i];
      if (target?.type !== "word") return { error: "parse error near `\\n'" };
      if (t.value === "<") command.input = target.value;
      else if (t.value.startsWith("2")) command.errRedirect = { file: target.value, append: t.value === "2>>" };
      else command.redirect = { file: target.value, append: t.value === ">>" };
    } else if (t.value === "|") {
      if (!endCommand()) return { error: "parse error near `|'" };
    } else {
      if (!endCommand()) return { error: `parse error near \`${t.value}'` };
      list.push({ joiner, pipeline });
      pipeline = [];
      joiner = t.value;
    }
  }

  if (command.argv.length) endCommand();
  else if (pipeline.length && tokens[tokens.length - 1]?.value === "|") return { error: "parse error near `|'" };
  if (pipeline.length) list.push({ joiner, pipeline });
  return { list };
}

export function splitList(line) {
  const parts = [];
  let joiner = null;
  let start = 0;
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      continue;
    }
    const op = line.startsWith("&&", i) ? "&&" : line.startsWith("||", i) ? "||" : c === ";" ? ";" : null;
    if (!op) continue;
    const text = line.slice(start, i);
    if (!text.trim()) return { error: `parse error near \`${op}'` };
    parts.push({ joiner, text });
    joiner = op;
    start = i + op.length;
    i += op.length - 1;
  }
  const rest = line.slice(start);
  if (rest.trim()) parts.push({ joiner, text: rest });
  else if (joiner && joiner !== ";") return { error: `parse error near \`${joiner}'` };
  return { parts };
}

export function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`);
}

export function quoteArg(name) {
  return name.replace(/([\s'"\\$|&;<>*?])/g, "\\$1");
}
