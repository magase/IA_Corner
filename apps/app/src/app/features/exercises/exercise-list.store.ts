import { inject, Injectable, signal } from '@angular/core';
import type { EquipmentType, ExerciseSummaryDto, SportDto } from '@corner/shared';
import { ApiError } from '../../core/api/api-error';
import { AccountApi, CatalogApi } from '../../core/api/corner-api';
import {
  EMPTY_FILTERS,
  hasMorePages,
  profileEquipment,
  strikingSports,
  toExerciseQuery,
  type ExerciseFilters,
} from './exercise-filters';

/** Estado de la lista de ejercicios: filtros, paginación infinita y material del perfil. */
@Injectable()
export class ExerciseListStore {
  private readonly catalog = inject(CatalogApi);
  private readonly account = inject(AccountApi);

  readonly filters = signal<ExerciseFilters>(EMPTY_FILTERS);
  readonly items = signal<ExerciseSummaryDto[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly loadMoreFailed = signal(false);
  readonly hasMore = signal(false);
  readonly sports = signal<SportDto[]>([]);
  /** El perfil (y su material) no está disponible: el filtro de material no se puede usar. */
  readonly equipmentUnavailable = signal(false);

  private page = 0;
  private seq = 0;
  private equipment: EquipmentType[] | null = null;

  /** Carga inicial (y al cambiar de idioma). */
  async init(): Promise<void> {
    await Promise.all([this.loadSports(), this.reload()]);
  }

  async loadSports(): Promise<void> {
    try {
      this.sports.set(strikingSports(await this.catalog.sports()));
    } catch {
      this.sports.set([]); // sin deportes, el filtro se oculta
    }
  }

  async update(patch: Partial<ExerciseFilters>): Promise<void> {
    this.filters.update((f) => ({ ...f, ...patch }));
    await this.reload();
  }

  /**
   * Activa o desactiva "solo con mi material". Devuelve el estado final:
   * si el perfil no se puede leer, el filtro queda desactivado.
   */
  async setOnlyMyEquipment(on: boolean): Promise<boolean> {
    if (on === this.filters().onlyMyEquipment) return on;
    if (on && !this.equipment) {
      try {
        this.equipment = profileEquipment((await this.account.getProfile()).equipment);
        this.equipmentUnavailable.set(false);
      } catch {
        this.equipmentUnavailable.set(true);
        return false;
      }
    }
    await this.update({ onlyMyEquipment: on });
    return on;
  }

  async reload(): Promise<void> {
    const seq = ++this.seq;
    this.loading.set(true);
    this.loadingMore.set(false);
    this.error.set(null);
    this.loadMoreFailed.set(false);
    try {
      const res = await this.catalog.exercises(toExerciseQuery(this.filters(), this.equipment, 1));
      if (seq !== this.seq) return;
      this.page = 1;
      this.items.set(res.items);
      this.total.set(res.total);
      this.hasMore.set(hasMorePages(res, res.items.length));
    } catch (e) {
      if (seq !== this.seq) return;
      this.error.set(ApiError.from(e));
      this.items.set([]);
      this.total.set(0);
      this.hasMore.set(false);
    } finally {
      if (seq === this.seq) this.loading.set(false);
    }
  }

  async loadMore(): Promise<void> {
    if (!this.hasMore() || this.loading() || this.loadingMore()) return;
    const seq = this.seq;
    const next = this.page + 1;
    this.loadingMore.set(true);
    this.loadMoreFailed.set(false);
    try {
      const res = await this.catalog.exercises(
        toExerciseQuery(this.filters(), this.equipment, next),
      );
      if (seq !== this.seq) return;
      const seen = new Set(this.items().map((i) => i.slug));
      const merged = [...this.items(), ...res.items.filter((i) => !seen.has(i.slug))];
      this.page = next;
      this.items.set(merged);
      this.total.set(res.total);
      this.hasMore.set(hasMorePages(res, merged.length));
    } catch {
      if (seq === this.seq) this.loadMoreFailed.set(true);
    } finally {
      if (seq === this.seq) this.loadingMore.set(false);
    }
  }
}
