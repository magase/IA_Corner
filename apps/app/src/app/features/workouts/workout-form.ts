import {
  FormArray,
  FormControl,
  FormGroup,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
  Validators,
} from '@angular/forms';
import type { MeasureType, PlanExerciseDto, PlanSessionDto } from '@corner/shared';
import type { WorkoutInput } from '../../core/api/corner-api';

/** Rangos equivalentes a apps/api/src/modules/workouts/domain/workout.ts. */
export const WORKOUT_LIMITS = {
  durationMin: { min: 1, max: 600, int: true },
  rpe: { min: 1, max: 10, int: true },
  feeling: { min: 1, max: 5, int: true },
  setIndex: { min: 1, max: 50, int: true },
  reps: { min: 0, max: 1000, int: true },
  weightKg: { min: 0, max: 500, int: false },
  seconds: { min: 1, max: 7200, int: true },
  rounds: { min: 1, max: 50, int: true },
} as const;
export const MAX_ENTRIES = 100;
export const MAX_NOTES = 1000;
export const MAX_SETS_PER_EXERCISE = WORKOUT_LIMITS.setIndex.max;

export type SetField = 'reps' | 'weightKg' | 'seconds' | 'rounds' | 'rpe';

/** Campos que se piden en cada serie según cómo se mide el ejercicio. */
export function fieldsFor(measure: MeasureType): SetField[] {
  switch (measure) {
    case 'REPS':
      return ['reps', 'weightKg', 'rpe'];
    case 'ROUNDS':
      return ['rounds', 'seconds', 'rpe'];
    case 'TIME':
    case 'DISTANCE':
      return ['seconds', 'rpe'];
  }
}

type Num = number | string | null | undefined;

/** Valor de un ion-input numérico → número o null (vacío). NaN si no es un número. */
export function toNum(v: Num): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  const s = v.trim().replace(',', '.');
  return s === '' ? null : Number(s);
}

/** Validador de rango opcional (vacío = válido), como `range()` de la API. */
export function rangeValidator(field: keyof typeof WORKOUT_LIMITS): ValidatorFn {
  const { min, max, int } = WORKOUT_LIMITS[field];
  return (c: AbstractControl): ValidationErrors | null => {
    const v = toNum(c.value as Num);
    if (v === null) return null;
    if (!Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) {
      return { range: { min, max } };
    }
    return null;
  };
}

/** "2026-11-27T18:30" (hora local) para un input datetime-local. */
export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Fecha → ISO 8601 con desfase horario local, p. ej. 2026-11-27T18:30:00+01:00. */
export function toIsoWithOffset(d: Date): string {
  const p = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  return `${toLocalInput(d)}:${p(d.getSeconds())}${sign}${p(off / 60)}:${p(off % 60)}`;
}

/** Igual que la API: no antes de 2000 ni más de 24 h en el futuro. */
export function performedAtValidator(now: () => Date = () => new Date()): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    const raw = c.value as string | null;
    if (!raw) return { required: true };
    const t = new Date(raw).getTime();
    if (Number.isNaN(t) || t < Date.UTC(2000, 0, 1) || t > now().getTime() + 24 * 3600_000) {
      return { performedAt: true };
    }
    return null;
  };
}

/** Cada serie necesita repeticiones, tiempo o rounds (EMPTY_ENTRY en la API). */
export const nonEmptySet: ValidatorFn = (g: AbstractControl): ValidationErrors | null => {
  const v = g.value as Record<SetField, Num>;
  return toNum(v.reps) === null && toNum(v.seconds) === null && toNum(v.rounds) === null
    ? { emptySet: true }
    : null;
};

/** Máximo de series por registro (TOO_MANY_ENTRIES). */
export const maxEntries: ValidatorFn = (a: AbstractControl): ValidationErrors | null => {
  const bySlug = new Map<string, number>();
  let total = 0;
  for (const e of (a as FormArray<ExerciseGroup>).controls) {
    const n = e.controls.sets.length;
    total += n;
    bySlug.set(e.controls.slug.value, (bySlug.get(e.controls.slug.value) ?? 0) + n);
  }
  if (total > MAX_ENTRIES) return { tooManyEntries: { max: MAX_ENTRIES } };
  if ([...bySlug.values()].some((n) => n > MAX_SETS_PER_EXERCISE)) {
    return { tooManySets: { max: MAX_SETS_PER_EXERCISE } };
  }
  return null;
};

export interface SetValue {
  reps?: number | null;
  weightKg?: number | null;
  seconds?: number | null;
  rounds?: number | null;
  rpe?: number | null;
}

const numCtrl = (field: keyof typeof WORKOUT_LIMITS, value: number | null = null) =>
  new FormControl<number | string | null>(value, { validators: [rangeValidator(field)] });

export function createSet(v: SetValue = {}) {
  return new FormGroup(
    {
      reps: numCtrl('reps', v.reps ?? null),
      weightKg: numCtrl('weightKg', v.weightKg ?? null),
      seconds: numCtrl('seconds', v.seconds ?? null),
      rounds: numCtrl('rounds', v.rounds ?? null),
      rpe: numCtrl('rpe', v.rpe ?? null),
    },
    { validators: [nonEmptySet] },
  );
}
export type SetGroup = ReturnType<typeof createSet>;

export interface ExerciseRef {
  slug: string;
  name: string;
  measureType: MeasureType;
}

export function createExercise(ref: ExerciseRef, sets: SetValue[] = [{}]) {
  return new FormGroup({
    slug: new FormControl(ref.slug, { nonNullable: true }),
    name: new FormControl(ref.name, { nonNullable: true }),
    measureType: new FormControl<MeasureType>(ref.measureType, { nonNullable: true }),
    sets: new FormArray<SetGroup>(sets.map((s) => createSet(s))),
  });
}
export type ExerciseGroup = ReturnType<typeof createExercise>;

export function createWorkoutForm(now: () => Date = () => new Date()) {
  return new FormGroup({
    performedAt: new FormControl(toLocalInput(now()), {
      nonNullable: true,
      validators: [performedAtValidator(now)],
    }),
    durationMin: numCtrl('durationMin'),
    rpe: numCtrl('rpe'),
    feeling: numCtrl('feeling'),
    notes: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(MAX_NOTES)],
    }),
    exercises: new FormArray<ExerciseGroup>([], { validators: [maxEntries] }),
  });
}
export type WorkoutForm = ReturnType<typeof createWorkoutForm>;

/** Primer número de una prescripción de repeticiones: "8-10" → 8, "AMRAP" → null. */
export function parseReps(reps: string | null): number | null {
  const m = reps?.match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return n <= WORKOUT_LIMITS.reps.max ? n : null;
}

const clampSec = (s: number | null) =>
  s === null ? null : Math.min(WORKOUT_LIMITS.seconds.max, Math.max(1, s));

/** Series prerrellenadas a partir de la prescripción del plan. */
export function setsFromPlan(e: PlanExerciseDto): SetValue[] {
  if (e.measureType === 'ROUNDS') {
    return [{ rounds: e.rounds ?? 1, seconds: clampSec(e.seconds) }];
  }
  const count = Math.min(MAX_SETS_PER_EXERCISE, Math.max(1, e.sets ?? 1));
  const value: SetValue =
    e.measureType === 'REPS'
      ? { reps: parseReps(e.reps) }
      : { seconds: clampSec(e.seconds) ?? null };
  return Array.from({ length: count }, () => ({ ...value }));
}

/** Rellena el formulario con los ejercicios de una sesión del plan. */
export function prefillFromSession(form: WorkoutForm, session: PlanSessionDto): void {
  const arr = form.controls.exercises;
  arr.clear();
  for (const e of session.exercises) {
    if (arr.controls.reduce((a, x) => a + x.controls.sets.length, 0) >= MAX_ENTRIES) break;
    arr.push(createExercise(e, setsFromPlan(e)));
  }
}

/** Convierte el formulario en el cuerpo de POST /me/workouts (solo campos del tipo de medida). */
export function toWorkoutInput(form: WorkoutForm, sessionId: string | null): WorkoutInput {
  const v = form.getRawValue();
  const notes = v.notes.trim();
  const indexBySlug = new Map<string, number>();
  return {
    performedAt: toIsoWithOffset(new Date(v.performedAt)),
    sessionId,
    durationMin: toNum(v.durationMin),
    rpe: toNum(v.rpe),
    feeling: toNum(v.feeling),
    notes: notes.length ? notes : null,
    entries: v.exercises.flatMap((ex) => {
      const fields = fieldsFor(ex.measureType);
      return ex.sets.map((s) => {
        const pick = (f: SetField) => (fields.includes(f) ? toNum(s[f]) : null);
        // Un mismo ejercicio puede aparecer en varios bloques: numeración continua por ejercicio.
        const setIndex = (indexBySlug.get(ex.slug) ?? 0) + 1;
        indexBySlug.set(ex.slug, setIndex);
        return {
          exerciseSlug: ex.slug,
          setIndex,
          reps: pick('reps'),
          weightKg: pick('weightKg'),
          seconds: pick('seconds'),
          rounds: pick('rounds'),
          rpe: pick('rpe'),
        };
      });
    }),
  };
}
