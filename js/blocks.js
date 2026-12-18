// Notes are stored as ordered blocks (table note_blocks). This turns them into HTML and plain text.
// Block kinds: heading {level,text} · text {html} · formula {lines} · list {ordered,items} ·
// table {head,rows} · note {html} · example {text,code} · html {html}.
// html fields come from trusted editors (Supabase table editor) and may hold inline tags.
import { esc } from './utils.js';

export function blocksHTML(blocks = []) {
  return blocks.map(b => {
    switch (b.kind) {
      case 'heading': { const h = b.level === 4 ? 'h4' : 'h3'; return `<${h}>${b.text || ''}</${h}>`; }
      case 'text': return `<p>${b.html || ''}</p>`;
      case 'formula': return `<div class="formula">${(b.lines || []).join('<br>')}</div>`;
      case 'list': { const l = b.ordered ? 'ol' : 'ul'; return `<${l}>${(b.items || []).map(x => `<li>${x}</li>`).join('')}</${l}>`; }
      case 'table': return `<div class="scroll"><table>${(b.rows || []).map((r, i) => { const c = b.head && i === 0 ? 'th' : 'td'; return `<tr>${r.map(x => `<${c}>${x}</${c}>`).join('')}</tr>`; }).join('')}</table></div>`;
      case 'note': return `<div class="note">${b.html || ''}</div>`;
      case 'example': return b.code ? `<pre><code>${esc(b.text || '')}</code></pre>` : `<p class="ex">${esc(b.text || '')}</p>`;
      case 'html': return b.html || '';
      default: return '';
    }
  }).join('\n');
}

// Plain text for search and for Nuto's course knowledge.
const strip = h => String(h || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
export function blocksPlain(blocks = []) {
  return blocks.map(b => {
    switch (b.kind) {
      case 'heading': return strip(b.text) + ':';
      case 'formula': return (b.lines || []).map(strip).join('\n');
      case 'list': return (b.items || []).map(x => '- ' + strip(x)).join('\n');
      case 'table': return (b.rows || []).map(r => r.map(strip).join(' | ')).join('\n');
      case 'example': return 'Example: ' + (b.text || '');
      default: return strip(b.html);
    }
  }).filter(Boolean).join('\n');
}
