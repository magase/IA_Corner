import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolveStaticFile } from './static-files.js';

let root: string;

beforeAll(() => {
  const base = mkdtempSync(join(tmpdir(), 'corner-static-'));
  root = join(base, 'browser');
  mkdirSync(join(root, 'i18n', 'es'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<!doctype html>');
  writeFileSync(join(root, 'main-ABCD1234.js'), 'js');
  writeFileSync(join(root, 'styles-WXYZ9876.css'), 'css');
  writeFileSync(join(root, 'favicon.png'), 'png');
  writeFileSync(join(root, 'robots.txt'), 'User-agent: *');
  writeFileSync(join(root, 'sitemap.xml'), '<urlset/>');
  writeFileSync(join(root, 'i18n', 'es', 'common.json'), '{}');
  writeFileSync(join(root, '.env'), 'SECRET=1');
  // Fichero hermano fuera de la raíz con un prefijo común (browser-secret).
  writeFileSync(join(base, 'browser-secret.txt'), 'secret');
});

afterAll(() => rmSync(join(root, '..'), { recursive: true, force: true }));

describe('resolveStaticFile', () => {
  it('serves hashed bundles as immutable', async () => {
    const f = await resolveStaticFile(root, '/main-ABCD1234.js');
    expect(f?.path).toBe(join(root, 'main-ABCD1234.js'));
    expect(f?.contentType).toBe('text/javascript; charset=utf-8');
    expect(f?.cacheControl).toContain('immutable');

    const css = await resolveStaticFile(root, '/styles-WXYZ9876.css');
    expect(css?.contentType).toBe('text/css; charset=utf-8');
  });

  it('serves non-hashed files without long caching', async () => {
    const f = await resolveStaticFile(root, '/i18n/es/common.json');
    expect(f?.contentType).toBe('application/json; charset=utf-8');
    expect(f?.cacheControl).toBe('no-cache');
    expect((await resolveStaticFile(root, '/favicon.png'))?.contentType).toBe('image/png');
  });

  it('serves crawler files (robots.txt, sitemap.xml) with their text types', async () => {
    const robots = await resolveStaticFile(root, '/robots.txt');
    expect(robots?.contentType).toBe('text/plain; charset=utf-8');
    const sitemap = await resolveStaticFile(root, '/sitemap.xml');
    expect(sitemap?.contentType).toBe('application/xml; charset=utf-8');
    expect(sitemap?.cacheControl).toBe('no-cache');
  });

  it('falls back to index.html for app routes (SPA)', async () => {
    for (const p of ['/', '/plan', '/auth/reset-password', '/wiki/creatina']) {
      const f = await resolveStaticFile(root, p);
      expect(f?.path).toBe(join(root, 'index.html'));
      expect(f?.contentType).toBe('text/html; charset=utf-8');
      expect(f?.cacheControl).toBe('no-cache');
    }
  });

  it('never handles API paths', async () => {
    expect(await resolveStaticFile(root, '/api/v1/health')).toBeNull();
    expect(await resolveStaticFile(root, '/api')).toBeNull();
  });

  it('returns null for missing assets instead of the SPA shell', async () => {
    expect(await resolveStaticFile(root, '/missing-12345678.js')).toBeNull();
    expect(await resolveStaticFile(root, '/i18n/xx/common.json')).toBeNull();
  });

  it('blocks path traversal and dotfiles', async () => {
    expect(await resolveStaticFile(root, '/../browser-secret.txt')).toBeNull();
    expect(await resolveStaticFile(root, '/%2e%2e/browser-secret.txt')).toBeNull();
    expect(await resolveStaticFile(root, '/..%2fbrowser-secret.txt')).toBeNull();
    expect(await resolveStaticFile(root, '/.env')).toBeNull();
    expect(await resolveStaticFile(root, '/i18n/%00.json')).toBeNull();
    expect(await resolveStaticFile(root, '/%E0%A4%A')).toBeNull();
  });
});
