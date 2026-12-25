// Pi's input area sits between two rules; the upper rule can include a spinner.
export function stripPiFooter(text) {
  const lines = text.split('\n');
  const rule = /^\s*─{2}.*─{6,}\s*$/;
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 8); i--) {
    if (!rule.test(lines[i])) continue;
    const footer = lines.slice(i + 1);
    if (!/^\s*(?:~|\/|[A-Za-z]:[\\/])/.test(footer[0] || '') ||
        !footer.some(line => /[↑↓]\d|\d+(?:\.\d+)?%\//.test(line))) continue;
    for (let j = i - 1; j >= 0; j--) {
      if (rule.test(lines[j])) return lines.slice(0, j).join('\n').trimEnd();
    }
  }
  return text;
}

const languages = new Map(Object.entries({ js: 'javascript', ts: 'typescript', py: 'python', rb: 'ruby', sh: 'bash', rs: 'rust', yml: 'yaml' }));

export function previewBlocks(lines) {
  const blocks = [];
  let code;
  for (const line of lines) {
    const fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w.+#-]*)\s*$/);
    if (code) {
      if (fence && !fence[2] && fence[1].startsWith(code.fence)) code = null;
      else code.lines.push(line);
    } else if (fence && fence[2]) {
      const lang = fence[2].toLowerCase();
      code = { language: languages.get(lang) || lang, fence: fence[1], lines: [] };
      blocks.push(code);
    } else blocks.push({ line });
  }
  return blocks.filter(b => !b.lines || b.lines.length);
}

export function lineColor(line, t) {
  if (/^\s*(?:Warning:|WARN\b)/i.test(line)) return t.ansi3;
  if (/^\s*(?:Error:|FAIL\b|[-−](?![- ]))/i.test(line)) return t.ansi1;
  if (/^\s*(?:\+|PASS\b|✓)/.test(line)) return t.ansi2;
  if (/^\s*(?:#{1,6} |\d+\. |\$ |❯ |(?:read|write|edit|bash) )/i.test(line)) return t.accent;
  return t.foreground;
}
