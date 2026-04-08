/**
 * markdown.js - 轻量 Markdown 渲染器（无依赖）
 * 支持：标题、粗体、斜体、代码块、行内代码、链接、图片、列表、引用、分割线、表格
 */

function renderMarkdown(text) {
  if (!text) return '<div class="preview-placeholder"><i class="fas fa-markdown"></i><p>Your markdown preview will appear here</p></div>';

  let html = text;

  // Escape HTML first
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Fenced code blocks ```lang\n...\n```
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code class="language-${lang}">${code.trimEnd()}</code></pre>`;
  });

  // Inline code `code`
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');

  // Headers
  html = html.replace(/^###### (.+)$/gm, '<h6>$1</h6>');
  html = html.replace(/^##### (.+)$/gm, '<h5>$1</h5>');
  html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Horizontal rule
  html = html.replace(/^[-*_]{3,}\s*$/gm, '<hr>');

  // Blockquote
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');

  // Bold + Italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/___(.+?)___/g, '<strong><em>$1</em></strong>');
  html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Strikethrough
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // Images before links
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Tables
  html = html.replace(/^(\|.+\|\n)(\|[-:| ]+\|\n)((?:\|.+\|\n?)*)/gm, (_, header, sep, body) => {
    const parseRow = (row) => row.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const ths = parseRow(header).map(h => `<th>${h}</th>`).join('');
    const trs = body.trim().split('\n').map(row => {
      const tds = parseRow(row).map(c => `<td>${c}</td>`).join('');
      return `<tr>${tds}</tr>`;
    }).join('');
    return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  });

  // Unordered list
  html = html.replace(/(^[*\-+] .+\n?)+/gm, (block) => {
    const items = block.trim().split('\n').map(l => `<li>${l.replace(/^[*\-+] /, '')}</li>`).join('');
    return `<ul>${items}</ul>`;
  });

  // Ordered list
  html = html.replace(/(^\d+\. .+\n?)+/gm, (block) => {
    const items = block.trim().split('\n').map(l => `<li>${l.replace(/^\d+\. /, '')}</li>`).join('');
    return `<ol>${items}</ol>`;
  });

  // Paragraphs — wrap lines not already wrapped in block elements
  const blockTags = /^<(h[1-6]|ul|ol|li|pre|blockquote|table|thead|tbody|tr|th|td|hr|img)/;
  html = html.split('\n').map(line => {
    if (!line.trim()) return '<br>';
    if (blockTags.test(line.trim())) return line;
    return `<p>${line}</p>`;
  }).join('\n');

  // Clean up multiple consecutive <br>
  html = html.replace(/(<br>\s*){3,}/g, '<br><br>');

  return html;
}
