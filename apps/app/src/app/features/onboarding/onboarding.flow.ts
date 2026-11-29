import { inject, Injectable } from '@angular/core';
import type { AthleteProfileDto } from '@corner/shared';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { AccountApi, PlansApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';

export interface SaveResult {
  /** El plan no se pudo generar (el perfil sí se guardó). */
  planError: ApiError | null;
}

/** Acciones del onboarding: consentimiento, perfil y primer plan. */
@Injectable({ providedIn: 'root' })
export class OnboardingFlow {
  private readonly account = inject(AccountApi);
  private readonly plans = inject(PlansApi);
  private readonly auth = inject(AuthService);
  private readonly me = inject(MeStore);

  async acceptHealthConsent(): Promise<void> {
    await this.account.setHealthConsent(true);
    this.auth.patchUser({ hasHealthConsent: true });
    // El consentimiento cambia /me: que se recargue cuando haga falta.
    this.me.clear();
  }

  /** Carga el perfil existente; null si aún no hay (PROFILE_NOT_FOUND). */
  async loadProfile(): Promise<AthleteProfileDto | null> {
    try {
      return await this.account.getProfile();
    } catch (e) {
      const err = ApiError.from(e);
      if (err.reason === 'PROFILE_NOT_FOUND' || err.status === 404) return null;
      throw err;
    }
  }

  /**
   * Guarda el perfil y, si se pide, genera el plan. Lanza si falla el guardado;
   * si falla solo el plan lo devuelve para que la UI decida.
   */
  async save(profile: AthleteProfileDto, generatePlan: boolean): Promise<SaveResult> {
    await this.account.saveProfile(profile);
    if (!generatePlan) return { planError: null };
    try {
      await this.plans.generateTraining();
      return { planError: null };
    } catch (e) {
      return { planError: ApiError.from(e) };
    }
  }
}
