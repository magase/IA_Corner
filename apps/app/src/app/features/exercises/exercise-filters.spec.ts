import type { SportDto } from '@corner/shared';
import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  EXERCISES_PAGE_SIZE,
  hasMorePages,
  isCategory,
  isDifficulty,
  profileEquipment,
  strikingSports,
  toExerciseQuery,
} from './exercise-filters';

describe('exercise filters', () => {
  it('maps profile equipment to valid unique enum values, defaulting to NONE', () => {
    expect(profileEquipment(['DUMBBELLS', 'FOO', 'DUMBBELLS', 'HEAVY_BAG'])).toEqual([
      'DUMBBELLS',
      'HEAVY_BAG',
    ]);
    expect(profileEquipment([])).toEqual(['NONE']);
    expect(profileEquipment(null)).toEqual(['NONE']);
  });

  it('builds the API query from UI filters', () => {
    expect(toExerciseQuery({ ...EMPTY_FILTERS, q: '   ' }, null, 1)).toEqual({
      q: null,
      category: null,
      difficulty: null,
      sport: null,
      equipment: null,
      page: 1,
      pageSize: EXERCISES_PAGE_SIZE,
    });
    const q = toExerciseQuery(
      {
        q: ' jab ',
        category: 'STRENGTH',
        difficulty: 'BEGINNER',
        sport: 'BOXING',
        onlyMyEquipment: true,
      },
      ['NONE', 'HEAVY_BAG'],
      3,
    );
    expect(q).toMatchObject({
      q: 'jab',
      category: 'STRENGTH',
      difficulty: 'BEGINNER',
      sport: 'BOXING',
      equipment: ['NONE', 'HEAVY_BAG'],
      page: 3,
      pageSize: 20,
    });
  });

  it('only sends equipment when the toggle is on', () => {
    expect(toExerciseQuery(EMPTY_FILTERS, ['NONE'], 1).equipment).toBeNull();
  });

  it('truncates very long searches', () => {
    expect(toExerciseQuery({ ...EMPTY_FILTERS, q: 'a'.repeat(300) }, null, 1).q).toHaveLength(200);
  });

  it('detects remaining pages', () => {
    expect(hasMorePages({ items: [1], page: 1, pageSize: 20, total: 40 }, 20)).toBe(true);
    expect(hasMorePages({ items: [1], page: 2, pageSize: 20, total: 40 }, 40)).toBe(false);
    expect(hasMorePages({ items: [], page: 3, pageSize: 20, total: 99 }, 40)).toBe(false);
  });

  it('hides grappling sports', () => {
    const sports = [
      { code: 'BOXING', category: 'STRIKING', name: 'Boxeo', description: '' },
      { code: 'BJJ', category: 'GRAPPLING', name: 'BJJ', description: '' },
    ] as SportDto[];
    expect(strikingSports(sports).map((s) => s.code)).toEqual(['BOXING']);
  });

  it('counts active filters and validates enum values', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(
      activeFilterCount({
        ...EMPTY_FILTERS,
        category: 'STRENGTH',
        sport: 'BOXING',
        onlyMyEquipment: true,
      }),
    ).toBe(3);
    expect(isCategory('STRENGTH')).toBe(true);
    expect(isCategory('ALL')).toBe(false);
    expect(isDifficulty('ADVANCED')).toBe(true);
    expect(isDifficulty(null)).toBe(false);
  });
});
