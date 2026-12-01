const API_PATH = '/api/v1';

/**
 * Ruta base de la API.
 * - Web: relativa, porque la propia API sirve la app (mismo origen, sin CORS).
 * - Nativo (Capacitor): el WebView no comparte origen con la API, así que se usa el origen
 *   HTTPS configurado. Sin origen (live reload en desarrollo) se mantiene la relativa.
 */
export function resolveApiBase(isNative: boolean, nativeOrigin: string): string {
  const origin = nativeOrigin.trim().replace(/\/+$/, '');
  if (!isNative || origin === '') return API_PATH;
  if (!origin.startsWith('https://')) {
    throw new Error('nativeApiOrigin must use https');
  }
  return origin + API_PATH;
}
