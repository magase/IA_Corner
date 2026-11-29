import type { WorkoutEntryDto, WorkoutHistoryDto, WorkoutLogDto } from '@corner/shared';

export type WorkoutSummary = WorkoutHistoryDto['items'][number];

/** Más reciente primero (la API ya ordena, pero al concatenar páginas lo garantizamos). */
export function sortNewestFirst<T extends { performedAt: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => Date.parse(b.performedAt) - Date.parse(a.performedAt));
}

/** Concatena una página nueva sin duplicados (por id). */
export function mergePage(current: readonly WorkoutSummary[], next: readonly WorkoutSummary[]) {
  const seen = new Set(current.map((i) => i.id));
  return sortNewestFirst([...current, ...next.filter((i) => !seen.has(i.id))]);
}

export interface Usage {
  used: number;
  limit: number;
  /** 0–1 para la barra de progreso. */
  ratio: number;
  full: boolean;
}

/** Uso del límite gratuito; null si es ilimitado. */
export function usage(total: number, limit: number | null): Usage | null {
  if (limit === null) return null;
  return {
    used: total,
    limit,
    ratio: limit > 0 ? Math.min(1, total / limit) : 1,
    full: total >= limit,
  };
}

export interface ExerciseEntries {
  slug: string;
  name: string;
  sets: WorkoutEntryDto[];
}

/** Agrupa las series por ejercicio manteniendo el orden de aparición. */
export function groupEntries(entries: readonly WorkoutEntryDto[]): ExerciseEntries[] {
  const map = new Map<string, ExerciseEntries>();
  for (const e of entries) {
    const g = map.get(e.exerciseSlug) ?? { slug: e.exerciseSlug, name: e.exerciseName, sets: [] };
    g.sets.push(e);
    map.set(e.exerciseSlug, g);
  }
  return [...map.values()].map((g) => ({
    ...g,
    sets: [...g.sets].sort((a, b) => a.setIndex - b.setIndex),
  }));
}

export interface TextPart {
  key: string;
  params?: Record<string, string | number>;
}

/** Descripción traducible de una serie registrada: "8 reps · 40 kg · RPE 8". */
export function setParts(e: WorkoutEntryDto): TextPart[] {
  const parts: TextPart[] = [];
  if (e.rounds !== null) parts.push({ key: 'workouts.set.rounds', params: { n: e.rounds } });
  if (e.reps !== null) parts.push({ key: 'workouts.set.reps', params: { n: e.reps } });
  if (e.seconds !== null) parts.push({ key: 'workouts.set.seconds', params: { n: e.seconds } });
  if (e.weightKg !== null) parts.push({ key: 'workouts.set.weight', params: { n: e.weightKg } });
  if (e.rpe !== null) parts.push({ key: 'workouts.set.rpe', params: { n: e.rpe } });
  return parts;
}

/** Clave de día local "YYYY-MM-DD". */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export interface CalendarDay {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  count: number;
}

/** Cuadrícula del mes (semanas de lunes a domingo) con el número de entrenos por día. */
export function monthGrid(
  year: number,
  month: number,
  items: readonly Pick<WorkoutLogDto, 'performedAt'>[],
  today: Date,
): CalendarDay[][] {
  const counts = new Map<string, number>();
  for (const i of items) {
    const k = dayKey(new Date(i.performedAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // lunes = 0
  const start = new Date(year, month, 1 - offset);
  const todayKey = dayKey(today);
  const weeks: CalendarDay[][] = [];
  const cursor = new Date(start);
  do {
    const week: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const k = dayKey(cursor);
      week.push({
        key: k,
        day: cursor.getDate(),
        inMonth: cursor.getMonth() === month,
        isToday: k === todayKey,
        count: counts.get(k) ?? 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  } while (cursor.getMonth() === month);
  return weeks;
}

/** Fecha y hora legibles según el idioma. */
export function formatDateTime(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatMonth(year: number, month: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(
    new Date(year, month, 1),
  );
}
