import { inject, Injectable } from '@angular/core';
import type {
  AthleteProfileDto,
  Difficulty,
  EquipmentDto,
  EquipmentType,
  ExerciseCategory,
  ExerciseDetailDto,
  ExerciseSummaryDto,
  MeResponse,
  NutritionPlanDto,
  Page,
  SportDto,
  TrainingPlanDto,
  WikiArticleDto,
  WikiCategory,
  WikiSummaryDto,
  WorkoutHistoryDto,
  WorkoutLogDto,
} from '@corner/shared';
import { ApiService } from './api.service';

export interface ExerciseQuery {
  category?: ExerciseCategory | null;
  difficulty?: Difficulty | null;
  sport?: string | null;
  equipment?: EquipmentType[] | null;
  q?: string | null;
  page?: number;
  pageSize?: number;
}

export interface WorkoutInput {
  performedAt: string; // ISO con zona
  sessionId?: string | null;
  durationMin?: number | null;
  rpe?: number | null;
  feeling?: number | null;
  notes?: string | null;
  entries: {
    exerciseSlug: string;
    setIndex: number;
    reps?: number | null;
    weightKg?: number | null;
    seconds?: number | null;
    rounds?: number | null;
    rpe?: number | null;
  }[];
}

/** Cuenta, consentimiento y perfil. */
@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly api = inject(ApiService);
  me = () => this.api.get<MeResponse>('/me');
  resendVerification = () => this.api.post<void>('/auth/resend-verification');
  setHealthConsent = (accepted: boolean) => this.api.put<void>('/me/consents/health', { accepted });
  getProfile = () => this.api.get<AthleteProfileDto>('/me/profile');
  saveProfile = (p: AthleteProfileDto) => this.api.put<AthleteProfileDto>('/me/profile', p);
  exportData = () => this.api.get<Record<string, unknown>>('/me/export');
  deleteAccount = (proof: { password?: string | null; googleIdToken?: string | null }) =>
    this.api.delete<void>('/me', {
      password: proof.password ?? null,
      googleIdToken: proof.googleIdToken ?? null,
    });
}

/** Pagos y suscripción. */
@Injectable({ providedIn: 'root' })
export class BillingApi {
  private readonly api = inject(ApiService);
  checkout = () => this.api.post<{ url: string }>('/billing/checkout');
  portal = () => this.api.post<{ url: string }>('/billing/portal');
}

/** Catálogo público: deportes, material, ejercicios y wiki. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly api = inject(ApiService);
  sports = () => this.api.get<SportDto[]>('/sports');
  equipment = () => this.api.get<EquipmentDto[]>('/equipment');
  exercises = (q: ExerciseQuery = {}) =>
    this.api.get<Page<ExerciseSummaryDto>>('/exercises', { ...q });
  exercise = (slug: string) =>
    this.api.get<ExerciseDetailDto>(`/exercises/${encodeURIComponent(slug)}`);
  wiki = (q: { category?: WikiCategory | null; q?: string | null } = {}) =>
    this.api.get<WikiSummaryDto[]>('/wiki', { ...q });
  article = (slug: string) => this.api.get<WikiArticleDto>(`/wiki/${encodeURIComponent(slug)}`);
}

/** Planes de entrenamiento y nutrición. */
@Injectable({ providedIn: 'root' })
export class PlansApi {
  private readonly api = inject(ApiService);
  training = () => this.api.get<TrainingPlanDto>('/me/plans/training');
  generateTraining = (
    mode: { mode: 'TEMPLATE' } | { mode: 'AI'; request: string; consentToAiProcessing: true } = {
      mode: 'TEMPLATE',
    },
  ) => this.api.post<TrainingPlanDto>('/me/plans/training', mode);
  nutrition = () => this.api.get<NutritionPlanDto>('/me/plans/nutrition');
  generateNutrition = (kind: 'GENERAL' | 'CALCULATED' = 'GENERAL') =>
    this.api.post<NutritionPlanDto>('/me/plans/nutrition', { kind });
}

/** Registro de entrenamientos. */
@Injectable({ providedIn: 'root' })
export class WorkoutsApi {
  private readonly api = inject(ApiService);
  history = (page = 1, pageSize = 20) =>
    this.api.get<WorkoutHistoryDto>('/me/workouts', { page, pageSize });
  get = (id: string) => this.api.get<WorkoutLogDto>(`/me/workouts/${encodeURIComponent(id)}`);
  log = (w: WorkoutInput) => this.api.post<WorkoutLogDto>('/me/workouts', w);
  delete = (id: string) => this.api.delete<void>(`/me/workouts/${encodeURIComponent(id)}`);
  deleteAll = () => this.api.delete<{ deleted: number }>('/me/workouts');
}
