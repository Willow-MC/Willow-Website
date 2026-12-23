// Reads the files Willow writes on its first start. They are plain enough that this needs no YAML library.
const value = (text) => {
  text = text.trim();
  if (text === "true" || text === "false") return { type: "switch", value: text === "true" };
  if (/^-?\d+(\.\d+)?$/.test(text)) return { type: "number", value: text };
  return { type: "text", value: text.replace(/^"|"$/g, "").replaceAll('\\"', '"') };
};

const docsOf = (lines) => {
  // lines of one paragraph belong together, empty ones and lists don't
  const out = [];
  for (const line of lines.flatMap((l) => l.split(/ (?=Possible values)/))) {
    if (/^Possible values/.test(line)) out.push("Possible values:");
    else if (line === "") out.push("");
    else if (/^\s*- |^https?:/.test(line)) out.push(line.trim());
    else if (out.length && out.at(-1) !== "" && !/^https?:/.test(out.at(-1)) && !out.at(-1).endsWith(":")) out[out.length - 1] += " " + line.trim();
    else out.push(line.trim());
  }
  return out.filter((l) => l !== "");
};

export function parseConfig(text) {
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  const root = { children: [] };
  const stack = [{ indent: -1, node: root }];
  let comment = [];
  let header = true;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!line.trim()) { if (header) { comment = []; header = false; } continue; }
    const indent = line.length - line.trimStart().length;
    if (line.trimStart().startsWith("#")) { comment.push(line.trimStart().slice(1).replace(/^ /, "")); continue; }
    header = false;
    while (line.endsWith("\\")) line = line.slice(0, -1) + lines[++i].trim().replace(/^\\/, "");
    const [, key, rest] = /^\s*([^:\s][^:]*):\s*(.*)$/.exec(line);
    while (stack.at(-1).indent >= indent) stack.pop();
    const node = { key };
    const docs = docsOf(comment);
    comment = [];
    if (docs.length) node.docs = docs;
    if (/changes gameplay/i.test(docs.join(" "))) node.gameplay = true;
    if (/\bexperimental\b/i.test(docs.join(" "))) node.experimental = true;
    if (rest === "[") {
      node.type = "list"; node.value = [];
      while (!lines[++i].trim().startsWith("]")) node.value.push(value(lines[i]).value);
    } else if (rest) Object.assign(node, value(rest));
    else if (/^\s*- /.test(lines[i + 1] ?? "")) {
      node.type = "list"; node.value = [];
      while (/^\s*- /.test(lines[i + 1] ?? "")) node.value.push(value(lines[++i].trim().slice(2)).value);
    } else {
      node.children = [];
      stack.at(-1).node.children.push(node);
      stack.push({ indent, node });
      continue;
    }
    stack.at(-1).node.children.push(node);
  }
  return root.children;
}

export const countOptions = (nodes) => nodes.reduce((n, node) => n + (node.children ? countOptions(node.children) : 1), 0);
