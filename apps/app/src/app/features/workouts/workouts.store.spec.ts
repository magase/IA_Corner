import { TestBed } from '@angular/core/testing';
import type { WorkoutHistoryDto } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api/api-error';
import { WorkoutsApi } from '../../core/api/corner-api';
import { WorkoutsStore } from './workouts.store';

const item = (n: number) => ({
  id: `w${n}`,
  performedAt: new Date(Date.UTC(2026, 10, 30 - n)).toISOString(),
  sessionId: null,
  durationMin: null,
  rpe: null,
  feeling: null,
  notes: null,
});
const page = (ns: number[], total: number, limit: number | null = 10): WorkoutHistoryDto => ({
  items: ns.map(item),
  total,
  limit,
});

describe('WorkoutsStore', () => {
  const api = { history: vi.fn(), delete: vi.fn(), deleteAll: vi.fn() };
  let store: WorkoutsStore;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: WorkoutsApi, useValue: api }] });
    store = TestBed.inject(WorkoutsStore);
  });

  it('loads the first page with usage', async () => {
    api.history.mockResolvedValue(page([1, 2], 2));
    await store.refresh();
    expect(api.history).toHaveBeenCalledWith(1, 20);
    expect(store.items().map((i) => i.id)).toEqual(['w1', 'w2']);
    expect(store.usage()).toMatchObject({ used: 2, limit: 10 });
    expect(store.hasMore()).toBe(false);
  });

  it('paginates and appends', async () => {
    api.history.mockResolvedValueOnce(
      page(
        Array.from({ length: 20 }, (_, i) => i + 1),
        21,
        null,
      ),
    );
    await store.refresh();
    expect(store.hasMore()).toBe(true);
    expect(store.usage()).toBeNull();
    api.history.mockResolvedValueOnce(page([21], 21, null));
    expect(await store.loadMore()).toBe(false);
    expect(api.history).toHaveBeenLastCalledWith(2, 20);
    expect(store.items()).toHaveLength(21);
  });

  it('keeps an error on failure', async () => {
    api.history.mockRejectedValue(new ApiError(500, 'X', null, null, 'x'));
    await store.refresh();
    expect(store.error()?.status).toBe(500);
    expect(store.loaded()).toBe(false);
  });

  it('deletes one and all', async () => {
    api.history.mockResolvedValue(page([1, 2], 2));
    await store.refresh();
    api.delete.mockResolvedValue(undefined);
    await store.remove('w1');
    expect(store.items().map((i) => i.id)).toEqual(['w2']);
    expect(store.total()).toBe(1);
    api.deleteAll.mockResolvedValue({ deleted: 1 });
    expect(await store.removeAll()).toBe(1);
    expect(store.items()).toEqual([]);
    expect(store.total()).toBe(0);
  });
});
