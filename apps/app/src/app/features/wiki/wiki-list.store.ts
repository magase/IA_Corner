import { inject, Injectable, signal } from '@angular/core';
import type { WikiCategory, WikiSummaryDto } from '@corner/shared';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi } from '../../core/api/corner-api';

/** Lista de artículos de la wiki con categoría y búsqueda. */
@Injectable()
export class WikiListStore {
  private readonly catalog = inject(CatalogApi);

  readonly category = signal<WikiCategory | null>(null);
  readonly q = signal('');
  readonly items = signal<WikiSummaryDto[]>([]);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);

  private seq = 0;

  async setCategory(category: WikiCategory | null): Promise<void> {
    if (category === this.category()) return;
    this.category.set(category);
    await this.load();
  }

  async setQuery(q: string): Promise<void> {
    if (q.trim() === this.q().trim()) return;
    this.q.set(q);
    await this.load();
  }

  async load(): Promise<void> {
    const seq = ++this.seq;
    this.loading.set(true);
    this.error.set(null);
    const q = this.q().trim().slice(0, 200);
    try {
      const items = await this.catalog.wiki({ category: this.category(), q: q || null });
      if (seq === this.seq) this.items.set(items);
    } catch (e) {
      if (seq === this.seq) {
        this.items.set([]);
        this.error.set(ApiError.from(e));
      }
    } finally {
      if (seq === this.seq) this.loading.set(false);
    }
  }
}
