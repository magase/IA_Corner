import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.corner.training',
  appName: 'Corner',
  webDir: 'dist/app/browser',
  plugins: {
    // Peticiones nativas: gestiona las cookies de sesión fuera del WebView.
    CapacitorHttp: { enabled: true },
  },
};

export default config;
