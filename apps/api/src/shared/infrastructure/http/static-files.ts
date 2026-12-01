import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

/**
 * Servidor de la build web (Angular) desde la propia API: mismo origen para app y API,
 * así la cookie de sesión funciona sin CORS. Solo GET/HEAD y nunca bajo `/api`.
 */

export interface StaticFile {
  path: string;
  size: number;
  contentType: string;
  cacheControl: string;
}

const HTML = 'text/html; charset=utf-8';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': HTML,
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

/** Ficheros con hash de contenido de Angular (p. ej. `main-ABCD1234.js`): nunca cambian. */
const HASHED = /-[A-Z0-9]{8}\.[a-z0-9]+$/;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const NO_CACHE = 'no-cache';

/**
 * CSP de la app web. Ionic necesita estilos inline; Google Identity Services carga su
 * script, sus estilos y un iframe desde accounts.google.com/gsi.
 */
export const WEB_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://accounts.google.com/gsi/",
    'frame-src https://accounts.google.com/gsi/',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  // El popup de Google necesita comunicarse con la ventana que lo abrió.
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

async function fileInfo(path: string): Promise<{ size: number } | null> {
  try {
    const s = await stat(path);
    return s.isFile() ? { size: s.size } : null;
  } catch {
    return null;
  }
}

export async function resolveStaticFile(
  root: string,
  pathname: string,
): Promise<StaticFile | null> {
  if (pathname === '/api' || pathname.startsWith('/api/')) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;

  const segments = decoded.split(/[\\/]/).filter(Boolean);
  // Bloquea `..`, `.` y ficheros ocultos (.env, .git…).
  if (segments.some((s) => s.startsWith('.'))) return null;

  const rootAbs = resolve(root);
  const target = resolve(rootAbs, ...segments);
  if (target !== rootAbs && !target.startsWith(rootAbs + sep)) return null;

  const found = await fileInfo(target);
  if (found) {
    const ext = extname(target).toLowerCase();
    return {
      path: target,
      size: found.size,
      contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream',
      cacheControl: HASHED.test(target) ? IMMUTABLE : NO_CACHE,
    };
  }

  // Un recurso con extensión que no existe es un 404, no la página de la app.
  const last = segments.at(-1);
  if (last !== undefined && extname(last) !== '') return null;

  const index = join(rootAbs, 'index.html');
  const indexInfo = await fileInfo(index);
  if (!indexInfo) return null;
  return {
    path: index,
    size: indexInfo.size,
    contentType: HTML,
    cacheControl: NO_CACHE,
  };
}

/** Envía el fichero. Devuelve false si la petición no corresponde a un fichero estático. */
export async function serveStatic(
  root: string,
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
): Promise<boolean> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const file = await resolveStaticFile(root, pathname);
  if (!file) return false;

  for (const [k, v] of Object.entries(WEB_SECURITY_HEADERS)) res.setHeader(k, v);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Length', String(file.size));
  res.setHeader('Cache-Control', file.cacheControl);
  res.writeHead(200);
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  await new Promise<void>((done) => {
    const stream = createReadStream(file.path);
    stream.on('error', () => {
      res.destroy();
      done();
    });
    stream.on('end', done);
    stream.pipe(res);
  });
  return true;
}
