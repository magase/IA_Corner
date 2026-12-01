import { inject, Injectable, signal } from '@angular/core';
import type { TrainingPlanDto } from '@corner/shared';
import { ApiError } from '../../core/api/api-error';
import { PlansApi } from '../../core/api/corner-api';

/** Qué mostrar cuando no se puede cargar el plan. */
export type PlanIssue = 'onboarding' | 'generate' | 'error';

export function classifyPlanError(err: ApiError): PlanIssue {
  switch (err.reason) {
    case 'HEALTH_CONSENT_REQUIRED':
    case 'PROFILE_NOT_FOUND':
      return 'onboarding';
    case 'PLAN_NOT_FOUND':
      return 'generate';
    default:
      return 'error';
  }
}

/** Plan de entrenamiento activo, compartido entre la semana y el detalle de sesión. */
@Injectable({ providedIn: 'root' })
export class PlanStore {
  private readonly api = inject(PlansApi);
  readonly plan = signal<TrainingPlanDto | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly issue = signal<PlanIssue | null>(null);

  /** Carga el plan (usa la caché salvo que `force` sea true). */
  async load(force = false): Promise<TrainingPlanDto | null> {
    if (!force && this.plan()) return this.plan();
    return this.run(() => this.api.training());
  }

  /**
   * Genera un plan nuevo. `request` → plan personalizado con IA (premium); solo se llama
   * tras aceptar el aviso de envío de datos a la IA, por eso el consentimiento va a `true`.
   */
  async generate(request?: string): Promise<TrainingPlanDto | null> {
    return this.run(() =>
      this.api.generateTraining(
        request ? { mode: 'AI', request, consentToAiProcessing: true } : { mode: 'TEMPLATE' },
      ),
    );
  }

  session(id: string) {
    return this.plan()?.sessions.find((s) => s.id === id) ?? null;
  }

  private async run(fn: () => Promise<TrainingPlanDto>): Promise<TrainingPlanDto | null> {
    this.loading.set(true);
    try {
      const plan = await fn();
      this.plan.set(plan);
      this.error.set(null);
      this.issue.set(null);
      return plan;
    } catch (e) {
      const err = ApiError.from(e);
      const issue = classifyPlanError(err);
      // Sin perfil o sin plan, el plan en caché ya no vale; otros fallos (402, red) lo conservan.
      if (issue !== 'error') this.plan.set(null);
      this.error.set(err);
      this.issue.set(issue);
      throw err;
    } finally {
      this.loading.set(false);
    }
  }
}
