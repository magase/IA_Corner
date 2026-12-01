import { InjectionToken } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

/** Subconjunto del plugin `@capgo/capacitor-social-login` que usamos (permite dobles en tests). */
export interface NativeGooglePlugin {
  initialize(options: {
    google: { webClientId?: string; iOSClientId?: string; mode: 'online' };
  }): Promise<void>;
  login(options: {
    provider: 'google';
    options: { scopes: string[] };
  }): Promise<{ provider: string; result: unknown }>;
}

export interface NativeGoogleDeps {
  /** `Capacitor.getPlatform()`: 'ios' | 'android' | 'web'. */
  platform: string;
  webClientId: string;
  iosClientId: string;
  loadPlugin: () => Promise<NativeGooglePlugin>;
}

/**
 * Login de Google en las apps nativas. Google Identity Services no funciona dentro del
 * WebView, así que en iOS/Android se usa el SDK nativo vía plugin y se envía el ID token
 * a `POST /auth/google`, igual que en web. La API valida `aud` contra GOOGLE_CLIENT_ID
 * (debe incluir el client ID web, usado por Android, y el de iOS).
 */
export class NativeGoogleSignIn {
  private initializing: Promise<NativeGooglePlugin> | null = null;

  constructor(private readonly deps: NativeGoogleDeps) {}

  get enabled(): boolean {
    if (this.deps.platform === 'android') return this.deps.webClientId.trim() !== '';
    if (this.deps.platform === 'ios') return this.deps.iosClientId.trim() !== '';
    return false;
  }

  /** Devuelve el ID token, o `null` si el usuario cancela. */
  async signIn(): Promise<string | null> {
    if (!this.enabled) throw new Error('Native Google sign-in is not available');
    const plugin = await this.init();
    let response: { result: unknown };
    try {
      response = await plugin.login({
        provider: 'google',
        options: { scopes: ['email', 'profile'] },
      });
    } catch (e) {
      if ((e as { code?: unknown } | null)?.code === 'USER_CANCELLED') return null;
      throw e;
    }
    const result = response.result as { responseType?: string; idToken?: string | null };
    if (result.responseType !== 'online' || !result.idToken) {
      throw new Error('Google did not return an ID token');
    }
    return result.idToken;
  }

  private init(): Promise<NativeGooglePlugin> {
    this.initializing ??= (async () => {
      const plugin = await this.deps.loadPlugin();
      const google =
        this.deps.platform === 'ios'
          ? { iOSClientId: this.deps.iosClientId, mode: 'online' as const }
          : { webClientId: this.deps.webClientId, mode: 'online' as const };
      await plugin.initialize({ google });
      return plugin;
    })().catch((e: unknown) => {
      this.initializing = null;
      throw e;
    });
    return this.initializing;
  }
}

export const NATIVE_GOOGLE = new InjectionToken<NativeGoogleSignIn>('NATIVE_GOOGLE', {
  providedIn: 'root',
  factory: () =>
    new NativeGoogleSignIn({
      platform: Capacitor.getPlatform(),
      webClientId: environment.googleClientId,
      iosClientId: environment.googleIosClientId,
      // Carga diferida: en web el plugin nunca se descarga.
      loadPlugin: async () =>
        (await import('@capgo/capacitor-social-login'))
          .SocialLogin as unknown as NativeGooglePlugin,
    }),
});
