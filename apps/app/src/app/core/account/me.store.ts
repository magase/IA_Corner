import { computed, inject, Injectable, signal } from '@angular/core';
import type { Feature, MeResponse } from '@corner/shared';
import { AccountApi } from '../api/corner-api';

/** Estado de la cuenta (usuario + plan + features). Se recarga tras cambios de consentimiento o plan. */
@Injectable({ providedIn: 'root' })
export class MeStore {
  private readonly api = inject(AccountApi);
  readonly me = signal<MeResponse | null>(null);
  readonly features = computed(() => new Set<Feature>(this.me()?.plan.features ?? []));
  readonly isPremium = computed(() => this.me()?.plan.tier === 'PREMIUM');
  readonly workoutLimit = computed(() => this.me()?.plan.limits.workoutLogRows ?? null);

  has(feature: Feature): boolean {
    return this.features().has(feature);
  }

  async load(): Promise<MeResponse> {
    const me = await this.api.me();
    this.me.set(me);
    return me;
  }

  /** Carga solo si aún no hay datos. */
  async ensure(): Promise<MeResponse> {
    return this.me() ?? this.load();
  }

  clear(): void {
    this.me.set(null);
  }
}
