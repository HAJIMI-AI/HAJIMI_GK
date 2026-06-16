// ============================================================
// 轻量 Markdown → HTML 渲染器（无外部依赖）
// ============================================================

type InlineHandler = (text: string) => string;

/** 转义 HTML */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** 内联：粗体、斜体、行内代码、图片、链接 */
function renderInline(text: string): string {
  // 转义（代码块内的已在外层保护）
  let out = escapeHtml(text);
  // 图片 ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:var(--radius-md);margin:0.25rem 0;" />');
  // 链接 [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" style="color:oklch(0.5 0.15 265);text-decoration:underline;">$1</a>');
  // 粗斜体 ***text***
  out = out.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // 粗体 **text**
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong style="font-weight:700;">$1</strong>');
  // 斜体 *text*
  out = out.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // 行内代码 `code`
  out = out.replace(/`([^`]+)`/g, '<code style="background:var(--muted);padding:1px 6px;border-radius:4px;font-size:0.85em;font-family:monospace;">$1</code>');
  return out;
}

/** 渲染一行（处理标题、列表、分隔线、引用等块级元素） */
function renderBlockLine(line: string): string {
  // 标题
  const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
  if (hMatch) {
    const level = hMatch[1].length;
    const sizes = ['1.3em', '1.15em', '1.05em', '1em', '0.95em', '0.9em'];
    return `<h${level} style="font-size:${sizes[level - 1]};font-weight:700;margin:0.75em 0 0.35em;line-height:1.4;">${renderInline(hMatch[2])}</h${level}>`;
  }
  // 分隔线
  if (/^[-*_]{3,}\s*$/.test(line)) return '<hr style="border:none;border-top:1px solid var(--border);margin:0.75em 0;" />';
  // 引用
  if (/^>\s?(.*)/.test(line)) {
    return `<blockquote style="border-left:3px solid oklch(0.5 0.15 265);padding:0.3em 0.8em;margin:0.25em 0;color:var(--muted-foreground);background:oklch(0.5 0.15 265 / 0.04);border-radius:0 var(--radius-sm) var(--radius-sm) 0;">${renderInline(line.replace(/^>\s?/, ''))}</blockquote>`;
  }
  // 无序列表
  const ulMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
  if (ulMatch) {
    const indent = Math.floor(ulMatch[1].length / 2);
    return `<li style="margin-left:${1 + indent * 1.2}em;list-style:disc;">${renderInline(ulMatch[2])}</li>`;
  }
  // 有序列表
  const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
  if (olMatch) {
    const indent = Math.floor(olMatch[1].length / 2);
    return `<li style="margin-left:${1 + indent * 1.2}em;list-style:decimal;">${renderInline(olMatch[2])}</li>`;
  }
  // 普通段落
  if (line.trim()) return `<p style="margin:0.15em 0;">${renderInline(line)}</p>`;
  return '';
}

/** 将 Markdown 文本渲染为 HTML */
export function renderMarkdown(md: string): string {
  const lines = md.split('\n');
  const html: string[] = [];
  let inCodeBlock = false;
  let codeBuf: string[] = [];
  let codeLang = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 代码块
    if (/^```/.test(line)) {
      if (inCodeBlock) {
        // 结束代码块
        html.push(`<pre style="background:oklch(0.15 0.01 260 / 0.95);color:oklch(0.9 0.01 260);padding:0.65rem 0.85rem;border-radius:var(--radius-md);overflow-x:auto;font-size:0.8em;line-height:1.5;margin:0.35em 0;"><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        codeBuf = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLang = line.slice(3).trim();
      }
      continue;
    }
    if (inCodeBlock) {
      codeBuf.push(line);
      continue;
    }

    // HTML table 支持
    if (/^\|.+\|$/.test(line) && lines[i + 1] && /^\|[\s\-:|]+\|$/.test(lines[i + 1])) {
      const headerCells = line.split('|').filter(c => c.trim()).map(c => `<th style="padding:0.3em 0.6em;border:1px solid var(--border);text-align:left;font-weight:600;">${renderInline(c.trim())}</th>`).join('');
      i++; // skip separator
      const bodyRows: string[] = [];
      while (i + 1 < lines.length && /^\|.+\|$/.test(lines[i + 1])) {
        i++;
        const cells = lines[i].split('|').filter(c => c.trim()).map(c => `<td style="padding:0.3em 0.6em;border:1px solid var(--border);">${renderInline(c.trim())}</td>`).join('');
        bodyRows.push(`<tr>${cells}</tr>`);
      }
      html.push(`<table style="border-collapse:collapse;width:100%;margin:0.35em 0;font-size:0.85em;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows.join('')}</tbody></table>`);
      continue;
    }

    html.push(renderBlockLine(line));
  }

  // 未闭合的代码块
  if (codeBuf.length > 0) {
    html.push(`<pre style="background:oklch(0.15 0.01 260 / 0.95);color:oklch(0.9 0.01 260);padding:0.65rem 0.85rem;border-radius:var(--radius-md);overflow-x:auto;font-size:0.8em;line-height:1.5;margin:0.35em 0;"><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  }

  return html.join('\n');
}
