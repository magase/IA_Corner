import type { WorkoutEntryDto } from '@corner/shared';
import { describe, expect, it } from 'vitest';
import {
  groupEntries,
  mergePage,
  monthGrid,
  setParts,
  usage,
  type WorkoutSummary,
} from './workouts-view';

const w = (id: string, performedAt: string): WorkoutSummary => ({
  id,
  performedAt,
  sessionId: null,
  durationMin: null,
  rpe: null,
  feeling: null,
  notes: null,
});

const entry = (over: Partial<WorkoutEntryDto>): WorkoutEntryDto => ({
  exerciseSlug: 'a',
  exerciseName: 'A',
  setIndex: 1,
  reps: null,
  weightKg: null,
  seconds: null,
  rounds: null,
  rpe: null,
  ...over,
});

describe('workouts view', () => {
  it('merges pages newest first without duplicates', () => {
    const merged = mergePage(
      [w('1', '2026-11-20T10:00:00Z'), w('2', '2026-11-25T10:00:00Z')],
      [w('2', '2026-11-25T10:00:00Z'), w('3', '2026-11-22T10:00:00Z')],
    );
    expect(merged.map((i) => i.id)).toEqual(['2', '3', '1']);
  });

  it('computes free-plan usage', () => {
    expect(usage(4, null)).toBeNull();
    expect(usage(4, 10)).toEqual({ used: 4, limit: 10, ratio: 0.4, full: false });
    expect(usage(10, 10)?.full).toBe(true);
  });

  it('groups entries by exercise and orders sets', () => {
    const g = groupEntries([
      entry({ setIndex: 2 }),
      entry({ exerciseSlug: 'b', exerciseName: 'B' }),
      entry({ setIndex: 1 }),
    ]);
    expect(g.map((x) => x.slug)).toEqual(['a', 'b']);
    expect(g[0].sets.map((s) => s.setIndex)).toEqual([1, 2]);
  });

  it('describes a set with only filled values', () => {
    expect(setParts(entry({ reps: 8, weightKg: 40, rpe: 8 })).map((p) => p.key)).toEqual([
      'workouts.set.reps',
      'workouts.set.weight',
      'workouts.set.rpe',
    ]);
  });

  it('builds a Monday-first month grid with counts', () => {
    const weeks = monthGrid(
      2026,
      10,
      [w('1', '2026-11-27T12:00:00'), w('2', '2026-11-27T18:00:00')],
      new Date(2026, 10, 27),
    );
    expect(weeks[0][0]).toMatchObject({ key: '2026-10-26', inMonth: false });
    expect(weeks.every((wk) => wk.length === 7)).toBe(true);
    const day = weeks.flat().find((d) => d.key === '2026-11-27');
    expect(day).toMatchObject({ count: 2, isToday: true, inMonth: true });
  });
});
