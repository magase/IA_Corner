import {
  FormControl,
  FormGroup,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import type {
  ActivityLevel,
  AthleteProfileDto,
  DietRestriction,
  Level,
  Sex,
  SportDto,
  TrainingGoal,
} from '@corner/shared';

/** Mismos rangos que la API (profile/domain/athlete-profile.ts). */
export const RANGES = {
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 250 },
  bodyFatPct: { min: 3, max: 60 },
  daysPerWeek: { min: 1, max: 7 },
  sessionMinutes: { min: 15, max: 240 },
} as const;
export const INJURIES_MAX = 1000;
export const MAX_SPORTS = 10;

export interface SportChoice {
  code: string;
  level: Level;
}

export const integerValidator: ValidatorFn = (c) => {
  const v = c.value;
  if (v === null || v === undefined || v === '') return null;
  return Number.isInteger(Number(v)) ? null : { integer: true };
};

export const numberValidator: ValidatorFn = (c) => {
  const v = c.value;
  if (v === null || v === undefined || v === '') return null;
  return Number.isFinite(Number(v)) ? null : { number: true };
};

/** Al menos un deporte y sin pasar del máximo. */
export const sportsValidator: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = (c.value ?? []) as SportChoice[];
  if (v.length === 0) return { sportRequired: true };
  if (v.length > MAX_SPORTS) return { tooMany: true };
  return null;
};

function range(key: keyof typeof RANGES): ValidatorFn[] {
  return [Validators.min(RANGES[key].min), Validators.max(RANGES[key].max), numberValidator];
}

/** Formulario agrupado por pasos del asistente (cada grupo se valida antes de avanzar). */
export function buildProfileForm() {
  const nn = <T>(value: T, validators: ValidatorFn[] = []) =>
    new FormControl<T>(value, { nonNullable: true, validators });
  return new FormGroup({
    body: new FormGroup({
      sex: new FormControl<Sex | null>(null, Validators.required),
      heightCm: new FormControl<number | null>(null, [
        Validators.required,
        integerValidator,
        ...range('heightCm'),
      ]),
      weightKg: new FormControl<number | null>(null, [Validators.required, ...range('weightKg')]),
      bodyFatPct: new FormControl<number | null>(null, range('bodyFatPct')),
    }),
    training: new FormGroup({
      level: new FormControl<Level | null>(null, Validators.required),
      goal: new FormControl<TrainingGoal | null>(null, Validators.required),
      activityLevel: new FormControl<ActivityLevel | null>(null, Validators.required),
    }),
    schedule: new FormGroup({
      daysPerWeek: nn<number>(3, [Validators.required, integerValidator, ...range('daysPerWeek')]),
      sessionMinutes: nn<number>(60, [
        Validators.required,
        integerValidator,
        ...range('sessionMinutes'),
      ]),
    }),
    sports: new FormGroup({
      sports: nn<SportChoice[]>([], [sportsValidator]),
    }),
    equipment: new FormGroup({
      equipment: nn<string[]>([]),
    }),
    health: new FormGroup({
      injuriesNotes: nn<string>('', [Validators.maxLength(INJURIES_MAX)]),
      dietRestrictions: nn<DietRestriction[]>([]),
    }),
  });
}

export type ProfileForm = ReturnType<typeof buildProfileForm>;
export type ProfileStep = keyof ProfileForm['controls'];
export const PROFILE_STEPS: readonly ProfileStep[] = [
  'body',
  'training',
  'schedule',
  'sports',
  'equipment',
  'health',
];

/** Número opcional del formulario: '' / null → null. */
function optionalNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Valor del formulario → DTO de la API. Sin DIET_RESTRICTIONS se envía la lista vacía. */
export function toProfileDto(form: ProfileForm, canUseDiet: boolean): AthleteProfileDto {
  const v = form.getRawValue();
  const notes = v.health.injuriesNotes.trim();
  return {
    sex: v.body.sex as Sex,
    heightCm: Math.round(Number(v.body.heightCm)),
    weightKg: Number(v.body.weightKg),
    bodyFatPct: optionalNumber(v.body.bodyFatPct),
    level: v.training.level as Level,
    goal: v.training.goal as TrainingGoal,
    activityLevel: v.training.activityLevel as ActivityLevel,
    daysPerWeek: Number(v.schedule.daysPerWeek),
    sessionMinutes: Number(v.schedule.sessionMinutes),
    injuriesNotes: notes.length ? notes : null,
    sports: v.sports.sports.map((s) => ({ code: s.code, level: s.level })),
    equipment: [...v.equipment.equipment],
    dietRestrictions: canUseDiet ? [...v.health.dietRestrictions] : [],
  };
}

/** DTO existente → formulario (edición). Descarta deportes/material que ya no estén en el catálogo. */
export function patchProfileForm(
  form: ProfileForm,
  p: AthleteProfileDto,
  catalog?: { sports?: readonly SportDto[]; equipment?: readonly { code: string }[] },
): void {
  const sportCodes = catalog?.sports ? new Set(catalog.sports.map((s) => s.code)) : null;
  const equipmentCodes = catalog?.equipment ? new Set(catalog.equipment.map((e) => e.code)) : null;
  form.patchValue({
    body: {
      sex: p.sex,
      heightCm: p.heightCm,
      weightKg: p.weightKg,
      bodyFatPct: p.bodyFatPct,
    },
    training: { level: p.level, goal: p.goal, activityLevel: p.activityLevel },
    schedule: { daysPerWeek: p.daysPerWeek, sessionMinutes: p.sessionMinutes },
    sports: {
      sports: p.sports.filter((s) => !sportCodes || sportCodes.has(s.code)),
    },
    equipment: {
      equipment: p.equipment.filter((c) => !equipmentCodes || equipmentCodes.has(c)),
    },
    health: {
      injuriesNotes: p.injuriesNotes ?? '',
      dietRestrictions: [...p.dietRestrictions],
    },
  });
}

/** Grappling no aparece en la app. */
export function selectableSports(sports: readonly SportDto[]): SportDto[] {
  return sports.filter((s) => s.category === 'STRIKING');
}

/** Añade o quita un deporte (nivel por defecto: el nivel general elegido). */
export function toggleSport(
  list: readonly SportChoice[],
  code: string,
  level: Level,
): SportChoice[] {
  return list.some((s) => s.code === code)
    ? list.filter((s) => s.code !== code)
    : [...list, { code, level }];
}

export function setSportLevel(
  list: readonly SportChoice[],
  code: string,
  level: Level,
): SportChoice[] {
  return list.map((s) => (s.code === code ? { ...s, level } : s));
}

/** "Sin material" excluye el resto y viceversa. */
export function toggleEquipment(list: readonly string[], code: string): string[] {
  if (list.includes(code)) return list.filter((c) => c !== code);
  if (code === 'NONE') return ['NONE'];
  return [...list.filter((c) => c !== 'NONE'), code];
}

export function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Paso del asistente al que pertenece un error de la API (details.field / reason). */
export function stepForApiError(reason: string | null, details: unknown): number | null {
  const field = (details as { field?: unknown } | null)?.field;
  const byField: Record<string, ProfileStep> = {
    heightCm: 'body',
    weightKg: 'body',
    bodyFatPct: 'body',
    daysPerWeek: 'schedule',
    sessionMinutes: 'schedule',
    sports: 'sports',
    equipment: 'equipment',
    dietRestrictions: 'health',
  };
  const byReason: Record<string, ProfileStep> = {
    SPORT_REQUIRED: 'sports',
    UNKNOWN_SPORT: 'sports',
    UNKNOWN_EQUIPMENT: 'equipment',
  };
  const step =
    (typeof field === 'string' ? byField[field] : undefined) ??
    (reason ? byReason[reason] : undefined);
  return step ? PROFILE_STEPS.indexOf(step) : null;
}

/** Clave i18n del primer error de un control numérico. */
export function numericErrorKey(errors: ValidationErrors | null | undefined): string | null {
  if (!errors) return null;
  if (errors['required']) return 'onboarding.validation.required';
  if (errors['integer']) return 'onboarding.validation.integer';
  if (errors['number']) return 'onboarding.validation.number';
  if (errors['min'] || errors['max']) return 'onboarding.validation.range';
  return 'onboarding.validation.invalid';
}
