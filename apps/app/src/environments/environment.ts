/** Configuración pública de la app (sin secretos). */
export const environment = {
  /**
   * Client ID **web** de Google. Lo usan Google Identity Services (web) y el SDK nativo de
   * Android (como server client ID). Vacío = botón de Google oculto en web y Android.
   */
  googleClientId: '',
  /** Client ID de Google para iOS. Vacío = botón de Google oculto en iOS. */
  googleIosClientId: '',
  /**
   * Origen HTTPS de la API para las apps nativas (p. ej. `https://corner.example.com`).
   * En web no se usa: la app y la API comparten origen.
   */
  nativeApiOrigin: 'https://ia-corner.simbad.net',
};
