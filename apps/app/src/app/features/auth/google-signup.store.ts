import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { PostAuthNavigator } from './post-auth';

export interface PendingGoogleSignup {
  idToken: string;
  email: string | null;
  suggestedName: string | null;
  redirect: string | null;
}

/**
 * Alta con Google a medias: el ID token se guarda SOLO en memoria (nunca en storage)
 * mientras el usuario completa fecha de nacimiento, nombre y términos.
 */
@Injectable({ providedIn: 'root' })
export class GoogleSignupStore {
  readonly pending = signal<PendingGoogleSignup | null>(null);

  set(p: PendingGoogleSignup): void {
    this.pending.set(p);
  }

  clear(): void {
    this.pending.set(null);
  }
}

function signupDetails(details: unknown): { email: string | null; suggestedName: string | null } {
  const d = (details ?? {}) as { email?: unknown; suggestedName?: unknown };
  return {
    email: typeof d.email === 'string' ? d.email : null,
    suggestedName: typeof d.suggestedName === 'string' ? d.suggestedName : null,
  };
}

/** Flujo común del botón de Google: login, o completar datos si la API los pide. */
@Injectable({ providedIn: 'root' })
export class GoogleAuthFlow {
  private readonly auth = inject(AuthService);
  private readonly lang = inject(LanguageService);
  private readonly store = inject(GoogleSignupStore);
  private readonly router = inject(Router);
  private readonly post = inject(PostAuthNavigator);

  /** Devuelve el error a mostrar, o null si ha navegado. */
  async signIn(idToken: string, redirect: string | null): Promise<ApiError | null> {
    try {
      const user = await this.auth.loginWithGoogle({ idToken, locale: this.lang.current() });
      this.store.clear();
      await this.post.go(user, redirect);
      return null;
    } catch (e) {
      const err = ApiError.from(e);
      if (err.reason === 'SIGNUP_DATA_REQUIRED') {
        this.store.set({ idToken, redirect, ...signupDetails(err.details) });
        await this.router.navigate(['/auth/google-complete']);
        return null;
      }
      return err;
    }
  }

  /** Reintenta el alta con el mismo ID token y los datos que faltaban. */
  async complete(data: { displayName: string; birthDate: string }): Promise<ApiError | null> {
    const p = this.store.pending();
    if (!p) return new ApiError(0, 'UNKNOWN_ERROR', 'INVALID_GOOGLE_TOKEN', null, 'no token');
    try {
      const user = await this.auth.loginWithGoogle({
        idToken: p.idToken,
        displayName: data.displayName.trim() || null,
        birthDate: data.birthDate,
        acceptTerms: true,
        locale: this.lang.current(),
      });
      this.store.clear();
      await this.post.go(user, p.redirect);
      return null;
    } catch (e) {
      return ApiError.from(e);
    }
  }
}
