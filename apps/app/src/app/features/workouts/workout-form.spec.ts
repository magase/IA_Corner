import type { PlanExerciseDto, PlanSessionDto } from '@corner/shared';
import { describe, expect, it } from 'vitest';
import {
  createExercise,
  createSet,
  createWorkoutForm,
  fieldsFor,
  maxEntries,
  parseReps,
  performedAtValidator,
  prefillFromSession,
  rangeValidator,
  setsFromPlan,
  toIsoWithOffset,
  toNum,
  toWorkoutInput,
} from './workout-form';
import { FormControl } from '@angular/forms';

const ex = (over: Partial<PlanExerciseDto> = {}): PlanExerciseDto => ({
  slug: 'push-up',
  name: 'Flexiones',
  category: 'STRENGTH',
  measureType: 'REPS',
  block: 'MAIN',
  sets: 3,
  reps: '8-10',
  seconds: null,
  rounds: null,
  restSec: 60,
  ...over,
});

const now = () => new Date('2026-11-27T18:30:00');

describe('workout form', () => {
  it('maps measure types to set fields', () => {
    expect(fieldsFor('REPS')).toEqual(['reps', 'weightKg', 'rpe']);
    expect(fieldsFor('ROUNDS')).toEqual(['rounds', 'seconds', 'rpe']);
    expect(fieldsFor('TIME')).toEqual(['seconds', 'rpe']);
  });

  it('parses numeric input values', () => {
    expect(toNum('')).toBeNull();
    expect(toNum(' 12,5 ')).toBe(12.5);
    expect(toNum(7)).toBe(7);
    expect(toNum('abc')).toBeNaN();
  });

  it('validates ranges like the API', () => {
    const rpe = rangeValidator('rpe');
    expect(rpe(new FormControl(null))).toBeNull();
    expect(rpe(new FormControl(10))).toBeNull();
    expect(rpe(new FormControl(11))).toEqual({ range: { min: 1, max: 10 } });
    expect(rpe(new FormControl(7.5))).not.toBeNull();
    const kg = rangeValidator('weightKg');
    expect(kg(new FormControl(22.5))).toBeNull();
    expect(kg(new FormControl(501))).not.toBeNull();
    expect(rangeValidator('seconds')(new FormControl(0))).not.toBeNull();
  });

  it('validates performedAt bounds', () => {
    const v = performedAtValidator(now);
    expect(v(new FormControl('2026-11-27T10:00'))).toBeNull();
    expect(v(new FormControl('1999-12-31T10:00'))).toEqual({ performedAt: true });
    expect(v(new FormControl('2026-11-29T10:00'))).toEqual({ performedAt: true });
    expect(v(new FormControl(''))).toEqual({ required: true });
  });

  it('requires reps, seconds or rounds in each set', () => {
    expect(createSet({ weightKg: 40 }).errors).toEqual({ emptySet: true });
    expect(createSet({ reps: 0 }).valid).toBe(true);
  });

  it('limits sets per exercise', () => {
    const form = createWorkoutForm(now);
    form.controls.exercises.push(
      createExercise(
        ex(),
        Array.from({ length: 51 }, () => ({ reps: 1 })),
      ),
    );
    expect(maxEntries(form.controls.exercises)).toEqual({ tooManySets: { max: 50 } });
  });

  it('formats ISO dates with the local offset', () => {
    const iso = toIsoWithOffset(new Date('2026-11-27T18:30:05'));
    expect(iso).toMatch(/^2026-11-27T18:30:05[+-]\d{2}:\d{2}$/);
    expect(new Date(iso).getTime()).toBe(new Date('2026-11-27T18:30:05').getTime());
  });

  it('prefills sets from the plan prescription', () => {
    expect(parseReps('8-10')).toBe(8);
    expect(parseReps('AMRAP')).toBeNull();
    expect(setsFromPlan(ex())).toEqual([{ reps: 8 }, { reps: 8 }, { reps: 8 }]);
    expect(
      setsFromPlan(ex({ measureType: 'ROUNDS', sets: null, reps: null, rounds: 5, seconds: 180 })),
    ).toEqual([{ rounds: 5, seconds: 180 }]);
    expect(setsFromPlan(ex({ measureType: 'TIME', sets: 2, reps: null, seconds: 30 }))).toEqual([
      { seconds: 30 },
      { seconds: 30 },
    ]);
  });

  it('builds the API body only with fields of the measure type', () => {
    const form = createWorkoutForm(now);
    const session: PlanSessionDto = {
      id: 's1',
      dayOfWeek: 5,
      focus: 'POWER',
      exercises: [
        ex({ sets: 2 }),
        ex({ slug: 'shadow', name: 'Sombra', measureType: 'ROUNDS', rounds: 3, seconds: 120 }),
        ex({ sets: 1, block: 'FINISHER' }),
      ],
    };
    prefillFromSession(form, session);
    // Valor oculto (no aplica a REPS) que no debe enviarse.
    form.controls.exercises.at(0).controls.sets.at(0).controls.seconds.setValue(99);
    form.controls.exercises.at(0).controls.sets.at(0).controls.weightKg.setValue('42,5');
    form.patchValue({ durationMin: 45, rpe: 8, feeling: 4, notes: '  buen día  ' });

    const body = toWorkoutInput(form, 's1');
    expect(body).toMatchObject({
      sessionId: 's1',
      durationMin: 45,
      rpe: 8,
      feeling: 4,
      notes: 'buen día',
    });
    expect(body.entries).toHaveLength(4);
    expect(body.entries[0]).toEqual({
      exerciseSlug: 'push-up',
      setIndex: 1,
      reps: 8,
      weightKg: 42.5,
      seconds: null,
      rounds: null,
      rpe: null,
    });
    expect(body.entries[2]).toMatchObject({ exerciseSlug: 'shadow', rounds: 3, seconds: 120 });
    // Mismo ejercicio en otro bloque: numeración continua.
    expect(body.entries[3]).toMatchObject({ exerciseSlug: 'push-up', setIndex: 3 });
  });

  it('sends null notes when empty', () => {
    const form = createWorkoutForm(now);
    expect(toWorkoutInput(form, null)).toMatchObject({
      notes: null,
      entries: [],
      durationMin: null,
    });
  });
});
