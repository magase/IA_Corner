import { computed, inject, Injectable, signal } from '@angular/core';
import type { NutritionPlanDto } from '@corner/shared';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { PlansApi } from '../../core/api/corner-api';
import { LanguageService } from '../../core/i18n/language.service';
import { PaywallService } from '../../core/paywall/paywall.service';
import { classifyError, toNutritionView } from './nutrition.view-model';

export type NutritionState =
  | { status: 'loading' }
  | { status: 'ready'; plan: NutritionPlanDto }
  | { status: 'missing' }
  | { status: 'onboarding'; error: ApiError }
  | { status: 'error'; error: ApiError };

export type GenerateResult = 'ok' | 'premium' | 'onboarding' | 'error';

/** Estado de la pantalla de nutrición (se provee en la página). */
@Injectable()
export class NutritionStore {
  private readonly api = inject(PlansApi);
  private readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly lang = inject(LanguageService);

  readonly state = signal<NutritionState>({ status: 'loading' });
  readonly busy = signal<'GENERAL' | 'CALCULATED' | null>(null);
  /** Último error de una acción (generar/calcular) cuando ya hay plan en pantalla. */
  readonly actionError = signal<ApiError | null>(null);

  readonly error = computed(() => {
    const s = this.state();
    return s.status === 'error' || s.status === 'onboarding' ? s.error : null;
  });
  readonly canCalculate = computed(() => this.me.features().has('MACRO_CALCULATOR'));
  readonly view = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? toNutritionView(s.plan, this.lang.current()) : null;
  });

  async load(opts: { silent?: boolean } = {}): Promise<void> {
    if (!opts.silent) this.state.set({ status: 'loading' });
    void this.me.ensure().catch(() => undefined);
    try {
      this.state.set({ status: 'ready', plan: await this.api.nutrition() });
    } catch (e) {
      this.applyError(ApiError.from(e));
    }
  }

  async generate(kind: 'GENERAL' | 'CALCULATED' = 'GENERAL'): Promise<GenerateResult> {
    if (this.busy()) return 'error';
    this.busy.set(kind);
    this.actionError.set(null);
    try {
      this.state.set({ status: 'ready', plan: await this.api.generateNutrition(kind) });
      return 'ok';
    } catch (e) {
      const err = ApiError.from(e);
      const kindOf = classifyError(err);
      // 402: el interceptor ya abre el paywall.
      if (kindOf === 'premium') return 'premium';
      if (kindOf === 'onboarding') {
        this.state.set({ status: 'onboarding', error: err });
        return 'onboarding';
      }
      if (this.state().status === 'ready') this.actionError.set(err);
      else this.state.set({ status: 'error', error: err });
      return 'error';
    } finally {
      this.busy.set(null);
    }
  }

  /** Premium: kcal y macros. Sin la feature se bloquea antes de llamar a la API. */
  async calculate(): Promise<GenerateResult> {
    if (!this.canCalculate()) {
      this.paywall.open('MACRO_CALCULATOR');
      return 'premium';
    }
    return this.generate('CALCULATED');
  }

  private applyError(err: ApiError): void {
    const kind = classifyError(err);
    if (kind === 'missing') this.state.set({ status: 'missing' });
    else if (kind === 'onboarding') this.state.set({ status: 'onboarding', error: err });
    else this.state.set({ status: 'error', error: err });
  }
}
