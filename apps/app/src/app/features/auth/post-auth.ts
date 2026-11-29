import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import type { PublicUserDto } from '@corner/shared';
import { MeStore } from '../../core/account/me.store';

/** Solo rutas internas: evita redirecciones abiertas (`//evil.com`, `https://...`). */
export function safeRedirect(redirect: string | null | undefined): string | null {
  if (!redirect || !redirect.startsWith('/') || redirect.startsWith('//')) return null;
  if (redirect.includes('\\') || redirect.startsWith('/auth')) return null;
  return redirect;
}

/** Destino tras iniciar sesión o registrarse. */
export function postAuthTarget(user: PublicUserDto, redirect: string | null | undefined): string {
  return safeRedirect(redirect) ?? (user.hasHealthConsent ? '/tabs/plan' : '/onboarding');
}

@Injectable({ providedIn: 'root' })
export class PostAuthNavigator {
  private readonly router = inject(Router);
  private readonly me = inject(MeStore);

  async go(user: PublicUserDto, redirect: string | null | undefined): Promise<void> {
    // Datos de cuenta de una sesión anterior: que se recarguen para este usuario.
    this.me.clear();
    await this.router.navigateByUrl(postAuthTarget(user, redirect), { replaceUrl: true });
  }
}
