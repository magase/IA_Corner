import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, startTestApp } from './helpers/build-test-app.js';

describe('Web app served by the API (STATIC_DIR)', () => {
  let dir: string;
  let app: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'corner-web-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Corner</title>');
    writeFileSync(join(dir, 'main-ABCD1234.js'), 'console.log(1)');
    app = await startTestApp({
      config: {
        corsOrigins: [ORIGIN],
        cookieSecure: true,
        trustProxyHops: 0,
        appUrl: ORIGIN,
        staticDir: dir,
      },
    });
  });

  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('serves the SPA shell with a CSP that allows the app and Google sign-in', async () => {
    const res = await fetch(`${app.base}/plan`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toContain('<title>Corner</title>');
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("script-src 'self' https://accounts.google.com/gsi/client");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('serves hashed assets with long cache and supports HEAD', async () => {
    const res = await fetch(`${app.base}/main-ABCD1234.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(await res.text()).toBe('console.log(1)');

    const head = await fetch(`${app.base}/main-ABCD1234.js`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-length')).toBe('14');
  });

  it('keeps the API untouched', async () => {
    const res = await fetch(`${app.base}/api/v1/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect((await fetch(`${app.base}/api/v1/nope`)).status).toBe(404);
  });

  it('returns 404 for missing assets and never serves files outside the directory', async () => {
    expect((await fetch(`${app.base}/missing-12345678.js`)).status).toBe(404);
    expect((await fetch(`${app.base}/..%2f..%2f..%2fetc%2fpasswd`)).status).toBe(404);
  });

  it('does not serve static files for non-GET methods', async () => {
    const res = await fetch(`${app.base}/plan`, { method: 'POST' });
    expect(res.status).toBe(404);
  });
});
