import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { AccountApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';

/** Versión mostrada en ajustes (mantener en sincronía con apps/app/package.json). */
export const APP_VERSION = '0.1.0';
export const EXPORT_FILENAME = 'corner-export.json';

export type ActionResult = { ok: true } | { ok: false; error: ApiError };

export type SettingsBusy = 'consent' | 'export' | 'delete' | 'logout' | null;

/** Descarga un objeto como fichero JSON (Blob + enlace temporal). */
export function downloadJson(data: unknown, filename: string, doc: Document = document): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Acciones de cuenta de la pantalla de ajustes (se provee en la página). */
@Injectable()
export class SettingsService {
  private readonly account = inject(AccountApi);
  private readonly auth = inject(AuthService);
  private readonly me = inject(MeStore);
  private readonly router = inject(Router);

  readonly busy = signal<SettingsBusy>(null);

  /** Retira el consentimiento de salud: la API borra perfil y planes. */
  withdrawConsent(): Promise<ActionResult> {
    return this.run('consent', async () => {
      await this.account.setHealthConsent(false);
      this.auth.patchUser({ hasHealthConsent: false });
      void this.me.load().catch(() => undefined);
    });
  }

  exportData(
    download: (data: unknown, filename: string) => void = downloadJson,
  ): Promise<ActionResult> {
    return this.run('export', async () => {
      download(await this.account.exportData(), EXPORT_FILENAME);
    });
  }

  deleteAccount(password: string): Promise<ActionResult> {
    return this.run('delete', async () => {
      await this.account.deleteAccount({ password });
      this.auth.clear();
      this.me.clear();
      await this.router.navigateByUrl('/auth/login', { replaceUrl: true });
    });
  }

  logout(): Promise<ActionResult> {
    return this.run('logout', async () => {
      try {
        await this.auth.logout();
      } catch {
        /* la sesión local ya está cerrada aunque falle la red */
      }
      this.me.clear();
      await this.router.navigateByUrl('/auth/login', { replaceUrl: true });
    });
  }

  private async run(
    kind: Exclude<SettingsBusy, null>,
    fn: () => Promise<void>,
  ): Promise<ActionResult> {
    if (this.busy()) return { ok: false, error: new ApiError(0, 'BUSY', null, null, 'busy') };
    this.busy.set(kind);
    try {
      await fn();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: ApiError.from(e) };
    } finally {
      this.busy.set(null);
    }
  }
}
