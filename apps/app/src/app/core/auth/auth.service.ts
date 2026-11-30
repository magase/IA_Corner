import { HttpBackend, HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import {
  CLIENT_HEADER,
  type AuthSessionResponse,
  type Locale,
  type PublicUserDto,
} from '@corner/shared';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../api/api-error';
import { API_BASE } from '../api/api.service';

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  birthDate: string;
  locale: Locale;
  acceptTerms: boolean;
}

export interface GoogleInput {
  idToken: string;
  birthDate?: string | null;
  displayName?: string | null;
  acceptTerms?: boolean;
  locale: Locale;
}

/**
 * Sesión: el access token vive solo en memoria (nunca en localStorage).
 * El refresh token va en una cookie httpOnly que JS no puede leer.
 * Usa HttpBackend para no pasar por el interceptor (evita bucles en el refresh).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly session = signal<{ accessToken: string; user: PublicUserDto } | null>(null);
  private refreshing: Promise<boolean> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  register(input: RegisterInput) {
    return this.authenticate('/auth/register', input);
  }

  login(email: string, password: string) {
    return this.authenticate('/auth/login', { email, password });
  }

  loginWithGoogle(input: GoogleInput) {
    return this.authenticate('/auth/google', input);
  }

  /** Renueva la sesión con la cookie. Las llamadas concurrentes comparten la misma petición. */
  refresh(): Promise<boolean> {
    this.refreshing ??= (async () => {
      try {
        const res = await firstValueFrom(
          this.http.post<AuthSessionResponse>(`${API_BASE}/auth/refresh`, null, {
            withCredentials: true,
            headers: { [CLIENT_HEADER]: '1' },
          }),
        );
        this.session.set({ accessToken: res.accessToken, user: res.user });
        return true;
      } catch {
        this.session.set(null);
        return false;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post(`${API_BASE}/auth/logout`, null, {
          withCredentials: true,
          headers: { [CLIENT_HEADER]: '1' },
        }),
      );
    } finally {
      this.session.set(null);
    }
  }

  async forgotPassword(email: string): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API_BASE}/auth/forgot-password`, { email }));
    } catch (e) {
      throw ApiError.from(e);
    }
  }

  async resetPassword(token: string, password: string): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API_BASE}/auth/reset-password`, { token, password }));
    } catch (e) {
      throw ApiError.from(e);
    }
  }

  async verifyEmail(token: string): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API_BASE}/auth/verify-email`, { token }));
    } catch (e) {
      throw ApiError.from(e);
    }
  }

  /** Tras borrar la cuenta o fallar el refresh. */
  clear(): void {
    this.session.set(null);
  }

  /** Actualiza el usuario en memoria (p. ej. tras dar el consentimiento). */
  patchUser(patch: Partial<PublicUserDto>): void {
    const s = this.session();
    if (s) this.session.set({ ...s, user: { ...s.user, ...patch } });
  }

  private async authenticate(path: string, body: unknown): Promise<PublicUserDto> {
    try {
      const res = await firstValueFrom(
        this.http.post<AuthSessionResponse>(API_BASE + path, body, { withCredentials: true }),
      );
      this.session.set({ accessToken: res.accessToken, user: res.user });
      return res.user;
    } catch (e) {
      throw ApiError.from(e);
    }
  }
}
