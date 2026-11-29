import { computed, inject, Injectable, signal } from '@angular/core';
import { ApiError } from '../../core/api/api-error';
import { WorkoutsApi } from '../../core/api/corner-api';
import { mergePage, usage, type WorkoutSummary } from './workouts-view';

export const PAGE_SIZE = 20;
/** Tamaño de página al cargar todo el historial (máximo de la API). */
const FULL_PAGE_SIZE = 50;
/** Tope de seguridad para la vista calendario. */
const MAX_FULL_ITEMS = 1000;

/** Historial de entrenamientos paginado, compartido entre lista, detalle y nuevo registro. */
@Injectable({ providedIn: 'root' })
export class WorkoutsStore {
  private readonly api = inject(WorkoutsApi);

  readonly items = signal<WorkoutSummary[]>([]);
  readonly total = signal(0);
  readonly limit = signal<number | null>(null);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<ApiError | null>(null);
  private pageSize = PAGE_SIZE;

  readonly hasMore = computed(() => this.items().length < this.total());
  readonly usage = computed(() => usage(this.total(), this.limit()));

  /** Primera página (reinicia la lista). */
  async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      const r = await this.api.history(1, PAGE_SIZE);
      this.pageSize = PAGE_SIZE;
      this.items.set(mergePage([], r.items));
      this.total.set(r.total);
      this.limit.set(r.limit);
      this.error.set(null);
      this.loaded.set(true);
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Siguiente página (scroll infinito). Devuelve false si no hay más. */
  async loadMore(): Promise<boolean> {
    if (!this.hasMore() || this.loading()) return false;
    this.loading.set(true);
    try {
      // Si el tamaño de página cambió, recalculamos la página a partir de lo ya cargado.
      const page = Math.floor(this.items().length / this.pageSize) + 1;
      const r = await this.api.history(page, this.pageSize);
      this.items.update((cur) => mergePage(cur, r.items));
      this.total.set(r.total);
      this.limit.set(r.limit);
      return r.items.length > 0 && this.hasMore();
    } catch (e) {
      this.error.set(ApiError.from(e));
      return false;
    } finally {
      this.loading.set(false);
    }
  }

  /** Carga todo el historial (vista calendario, premium). */
  async loadAll(): Promise<void> {
    this.loading.set(true);
    try {
      let page = 1;
      let all: WorkoutSummary[] = [];
      for (;;) {
        const r = await this.api.history(page, FULL_PAGE_SIZE);
        all = mergePage(all, r.items);
        this.total.set(r.total);
        this.limit.set(r.limit);
        if (!r.items.length || all.length >= r.total || all.length >= MAX_FULL_ITEMS) break;
        page++;
      }
      this.pageSize = FULL_PAGE_SIZE;
      this.items.set(all);
      this.loaded.set(true);
      this.error.set(null);
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.loading.set(false);
    }
  }

  async remove(id: string): Promise<void> {
    await this.api.delete(id);
    this.items.update((cur) => cur.filter((i) => i.id !== id));
    this.total.update((t) => Math.max(0, t - 1));
  }

  async removeAll(): Promise<number> {
    const r = await this.api.deleteAll();
    this.items.set([]);
    this.total.set(0);
    return r.deleted;
  }
}
