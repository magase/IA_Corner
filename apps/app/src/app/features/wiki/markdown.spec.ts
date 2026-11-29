import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('renders markdown and shifts headings one level down', () => {
    const html = renderMarkdown('# Proteína\n\nTexto **clave**.\n\n- uno\n- dos');
    expect(html).toContain('<h2>Proteína</h2>');
    expect(html).toContain('<strong>clave</strong>');
    expect(html).toContain('<li>uno</li>');
  });

  it('escapes embedded HTML', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\nHola <b>x</b>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<b>');
  });

  it('returns an empty string for empty input', () => {
    expect(renderMarkdown(null)).toBe('');
    expect(renderMarkdown('')).toBe('');
  });
});
