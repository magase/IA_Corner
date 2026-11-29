import { Marked, type Tokens } from 'marked';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/**
 * Markdown de la wiki → HTML.
 * - Los títulos bajan un nivel (el h1 es el título del artículo).
 * - El HTML embebido se muestra como texto (y Angular sanea igualmente el resultado de [innerHTML]).
 */
const md = new Marked({
  gfm: true,
  breaks: false,
  async: false,
  renderer: {
    heading({ tokens, depth }: Tokens.Heading): string {
      const level = Math.min(depth + 1, 6);
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
    },
    html({ text }: Tokens.HTML | Tokens.Tag): string {
      return escapeHtml(text);
    },
  },
});

export function renderMarkdown(source: string | null | undefined): string {
  if (!source) return '';
  return md.parse(source, { async: false });
}
