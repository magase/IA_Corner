import { TestBed } from '@angular/core/testing';
import type { ExerciseSummaryDto, Page } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api/api-error';
import { AccountApi, CatalogApi } from '../../core/api/corner-api';
import { ExerciseListStore } from './exercise-list.store';

const ex = (slug: string): ExerciseSummaryDto => ({
  slug,
  name: slug,
  category: 'STRENGTH',
  difficulty: 'BEGINNER',
  measureType: 'REPS',
  primaryMuscles: [],
  equipment: ['NONE'],
  sports: [],
  thumbnailUrl: null,
});

const page = (items: ExerciseSummaryDto[], p: number, total: number): Page<ExerciseSummaryDto> => ({
  items,
  page: p,
  pageSize: 20,
  total,
});

describe('ExerciseListStore', () => {
  let catalog: { exercises: ReturnType<typeof vi.fn>; sports: ReturnType<typeof vi.fn> };
  let account: { getProfile: ReturnType<typeof vi.fn> };
  let store: ExerciseListStore;

  beforeEach(() => {
    catalog = { exercises: vi.fn(), sports: vi.fn().mockResolvedValue([]) };
    account = { getProfile: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        ExerciseListStore,
        { provide: CatalogApi, useValue: catalog },
        { provide: AccountApi, useValue: account },
      ],
    });
    store = TestBed.inject(ExerciseListStore);
  });

  it('loads the first page and appends further pages without duplicates', async () => {
    catalog.exercises
      .mockResolvedValueOnce(page([ex('a'), ex('b')], 1, 3))
      .mockResolvedValueOnce(page([ex('b'), ex('c')], 2, 3));
    await store.reload();
    expect(store.items().map((i) => i.slug)).toEqual(['a', 'b']);
    expect(store.hasMore()).toBe(true);

    await store.loadMore();
    expect(catalog.exercises).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 20 }),
    );
    expect(store.items().map((i) => i.slug)).toEqual(['a', 'b', 'c']);
    expect(store.hasMore()).toBe(false);
  });

  it('flags a failed "load more" without dropping loaded items', async () => {
    catalog.exercises
      .mockResolvedValueOnce(page([ex('a')], 1, 5))
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', null, null, 'x'));
    await store.reload();
    await store.loadMore();
    expect(store.loadMoreFailed()).toBe(true);
    expect(store.items()).toHaveLength(1);
  });

  it('exposes the error when the first page fails', async () => {
    catalog.exercises.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', null, null, 'x'));
    await store.reload();
    expect(store.error()?.code).toBe('INTERNAL');
    expect(store.items()).toEqual([]);
  });

  it('filters by profile equipment when the toggle is on', async () => {
    account.getProfile.mockResolvedValue({ equipment: ['HEAVY_BAG', 'JUMP_ROPE'] });
    catalog.exercises.mockResolvedValue(page([], 1, 0));
    expect(await store.setOnlyMyEquipment(true)).toBe(true);
    expect(catalog.exercises).toHaveBeenLastCalledWith(
      expect.objectContaining({ equipment: ['HEAVY_BAG', 'JUMP_ROPE'] }),
    );
  });

  it('keeps the toggle off when the profile cannot be read', async () => {
    account.getProfile.mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'PROFILE_NOT_FOUND', null, 'x'),
    );
    expect(await store.setOnlyMyEquipment(true)).toBe(false);
    expect(store.equipmentUnavailable()).toBe(true);
    expect(store.filters().onlyMyEquipment).toBe(false);
    expect(catalog.exercises).not.toHaveBeenCalled();
  });

  it('ignores stale responses', async () => {
    let resolveFirst!: (v: Page<ExerciseSummaryDto>) => void;
    catalog.exercises
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce(page([ex('new')], 1, 1));
    const first = store.update({ q: 'old' });
    await store.update({ q: 'new' });
    resolveFirst(page([ex('old')], 1, 1));
    await first;
    expect(store.items().map((i) => i.slug)).toEqual(['new']);
  });
});
