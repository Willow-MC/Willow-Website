// The part of Markdown the docs use: headings, paragraphs, lists, tables, code, notes and links.
export const escape = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[`*>#]/g, "").replace(/\[!\w+\]/g, "").replace(/\s+/g, " ").trim();
const slug = (s) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const inline = (s) => {
  const code = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(c) - 1}\u0000`);
  return escape(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escape(code[i])}</code>`);
};

const paint = (text, lang) => {
  if (lang === "yaml") return text.split("\n").map((l) => {
    const m = /^(\s*)(- )?([\w.-]+)(:)(.*)$/.exec(l);
    if (/^\s*#/.test(l)) return `<i>${escape(l)}</i>`;
    return m ? `${m[1]}${m[2] ?? ""}<b>${escape(m[3])}</b>:<span>${escape(m[5])}</span>` : escape(l);
  }).join("\n");
  if (lang === "java") return escape(text).replace(/(\/\/[^\n]*)|\b(public|final|void|if|return|new|class|extends|implements|static|import)\b/g, (_, c, k) => c ? `<i>${c}</i>` : `<b>${k}</b>`);
  return escape(text).split("\n").map((l) => /^\s*#/.test(l) ? `<i>${l}</i>` : l).join("\n");
};

export const codeBlock = (text, lang = "", title = "") =>
  `<figure class="code">${title ? `<figcaption>${escape(title)}</figcaption>` : ""}<pre tabindex="0"><code>${paint(text, lang)}</code></pre><button type="button" class="copy">Copy</button></figure>`;

export function markdown(text) {
  const headings = [];
  const blocks = [];
  const lines = text.split("\n");
  let i = 0;
  const until = (stop) => { const from = i; while (i < lines.length && !stop(lines[i])) i++; return lines.slice(from, i); };
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) i++;
    else if ((m = /^```(\w*)\s*(.*)$/.exec(line))) {
      i++;
      const body = until((l) => l.startsWith("```"));
      i++;
      blocks.push(codeBlock(body.join("\n"), m[1], m[2]));
    } else if ((m = /^(#{2,3}) (.+)$/.exec(line))) {
      i++;
      const h = { level: m[1].length, text: m[2], html: inline(m[2]), id: slug(m[2]) };
      headings.push(h);
      blocks.push(`<h${h.level} id="${h.id}"><a href="#${h.id}">${h.html}</a></h${h.level}>`);
    } else if (line.startsWith("> [!")) {
      const kind = /\[!(\w+)\]/.exec(line)[1].toLowerCase();
      i++;
      const body = until((l) => !l.startsWith(">")).map((l) => l.replace(/^> ?/, "")).join(" ");
      blocks.push(`<aside class="note ${kind}"><strong>${{ note: "Good to know", warning: "Careful", tip: "Tip" }[kind]}</strong><p>${inline(body)}</p></aside>`);
    } else if (line.startsWith("|")) {
      const rows = until((l) => !l.startsWith("|")).map((l) => l.replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => inline(c.trim().replaceAll("\\|", "|"))));
      blocks.push(`<div class="table" tabindex="0"><table><thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.slice(2).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (/^(- |\d+\. )/.test(line)) {
      const tag = line.startsWith("- ") ? "ul" : "ol";
      const items = [];
      while (i < lines.length && (/^(- |\d+\. )/.test(lines[i]) || /^ {2,}\S/.test(lines[i]))) {
        if (/^(- |\d+\. )/.test(lines[i])) items.push(lines[i].replace(/^(- |\d+\. )/, ""));
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      blocks.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
    } else if (line.startsWith("<")) blocks.push(until((l) => !l.trim()).join("\n"));
    else blocks.push(`<p>${inline(until((l) => !l.trim() || /^(#|```|\||- |\d+\. |> )/.test(l)).join(" "))}</p>`);
  }
  return { html: blocks.join("\n"), headings };
}
