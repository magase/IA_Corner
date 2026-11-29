import type { PlanExerciseDto, PlanSessionDto } from '@corner/shared';
import { describe, expect, it } from 'vitest';
import {
  estimateSessionMinutes,
  formatSeconds,
  groupByBlock,
  isoWeekday,
  prescription,
  suggestedTimer,
  weekCards,
} from './plan-view';

const ex = (p: Partial<PlanExerciseDto>): PlanExerciseDto => ({
  slug: 'push-up',
  name: 'Flexiones',
  category: 'STRENGTH',
  measureType: 'REPS',
  block: 'MAIN',
  sets: null,
  reps: null,
  seconds: null,
  rounds: null,
  restSec: null,
  ...p,
});

const session = (
  id: string,
  dayOfWeek: number,
  exercises: PlanExerciseDto[] = [],
): PlanSessionDto => ({
  id,
  dayOfWeek,
  focus: 'POWER',
  exercises,
});

describe('plan-view', () => {
  it('isoWeekday maps Sunday to 7 and Monday to 1', () => {
    expect(isoWeekday(new Date(2026, 10, 29))).toBe(7); // domingo
    expect(isoWeekday(new Date(2026, 10, 30))).toBe(1); // lunes
  });

  it('formats seconds', () => {
    expect(formatSeconds(45)).toBe('45 s');
    expect(formatSeconds(90)).toBe('1:30');
    expect(formatSeconds(180)).toBe('3:00');
  });

  it('builds prescriptions for each measure', () => {
    expect(prescription(ex({ sets: 3, reps: '8-10', restSec: 90 }))).toEqual([
      { key: 'plan.rx.setsReps', params: { sets: 3, reps: '8-10' } },
      { key: 'plan.rx.rest', params: { time: '1:30' } },
    ]);
    expect(prescription(ex({ rounds: 5, seconds: 180, restSec: 60 }))[0]).toEqual({
      key: 'plan.rx.roundsTime',
      params: { rounds: 5, time: '3:00' },
    });
    expect(prescription(ex({ sets: 2, seconds: 30 }))).toEqual([
      { key: 'plan.rx.setsTime', params: { sets: 2, time: '30 s' } },
    ]);
    expect(prescription(ex({ seconds: 600 }))[0].key).toBe('plan.rx.time');
    expect(prescription(ex({}))).toEqual([]);
  });

  it('groups by canonical block order and drops empty blocks', () => {
    const groups = groupByBlock([
      ex({ block: 'COOLDOWN', slug: 'a' }),
      ex({ block: 'WARMUP', slug: 'b' }),
      ex({ block: 'MAIN', slug: 'c' }),
    ]);
    expect(groups.map((g) => g.block)).toEqual(['WARMUP', 'MAIN', 'COOLDOWN']);
  });

  it('estimates duration rounded to 5 minutes with a 5 minute minimum', () => {
    expect(estimateSessionMinutes(session('s', 1))).toBe(5);
    // 5 rounds × 3 min + 4 × 1 min descanso + 30 s transición ≈ 19.5 min → 20
    expect(
      estimateSessionMinutes(session('s', 1, [ex({ rounds: 5, seconds: 180, restSec: 60 })])),
    ).toBe(20);
  });

  it('sorts week cards and highlights today', () => {
    const monday = new Date(2026, 10, 30);
    const cards = weekCards([session('b', 4), session('a', 1)], monday);
    expect(cards.map((c) => c.session.id)).toEqual(['a', 'b']);
    expect(cards.map((c) => c.isToday)).toEqual([true, false]);
  });

  it('suggests a timer from the first rounds exercise', () => {
    expect(suggestedTimer(null)).toEqual({ roundSec: 180, restSec: 60, rounds: 3 });
    expect(
      suggestedTimer(session('s', 1, [ex({}), ex({ rounds: 6, seconds: 120, restSec: 30 })])),
    ).toEqual({ roundSec: 120, restSec: 30, rounds: 6 });
  });
});
