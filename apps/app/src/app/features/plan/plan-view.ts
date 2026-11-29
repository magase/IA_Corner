import {
  SessionBlocks,
  type PlanExerciseDto,
  type PlanSessionDto,
  type SessionBlock,
} from '@corner/shared';

/** Fragmento de texto traducible: clave i18n + parámetros. */
export interface TextPart {
  key: string;
  params?: Record<string, string | number>;
}

/** Día ISO de la semana (1 = lunes … 7 = domingo). */
export function isoWeekday(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

/** 45 → "45 s"; 90 → "1:30"; 180 → "3:00". */
export function formatSeconds(total: number): string {
  if (total < 60) return `${total} s`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Tiempo de trabajo estimado para una serie de repeticiones (s). */
const REP_SET_SEC = 40;
/** Transición entre ejercicios (s). */
const TRANSITION_SEC = 30;

/** Duración estimada de un ejercicio en segundos. */
export function exerciseSeconds(e: PlanExerciseDto): number {
  const rest = e.restSec ?? 0;
  if (e.rounds) {
    const work = e.seconds ?? 180;
    return e.rounds * work + Math.max(0, e.rounds - 1) * rest;
  }
  const sets = e.sets ?? 1;
  const work = e.seconds ?? REP_SET_SEC;
  return sets * work + Math.max(0, sets - 1) * rest;
}

/** Duración estimada de la sesión en minutos, redondeada a múltiplos de 5 (mínimo 5). */
export function estimateSessionMinutes(s: PlanSessionDto): number {
  const sec = s.exercises.reduce((acc, e) => acc + exerciseSeconds(e) + TRANSITION_SEC, 0);
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
}

export interface BlockGroup {
  block: SessionBlock;
  exercises: PlanExerciseDto[];
}

/** Agrupa por bloque en el orden canónico (calentamiento → vuelta a la calma), sin bloques vacíos. */
export function groupByBlock(exercises: readonly PlanExerciseDto[]): BlockGroup[] {
  return SessionBlocks.map((block) => ({
    block,
    exercises: exercises.filter((e) => e.block === block),
  })).filter((g) => g.exercises.length > 0);
}

/** Prescripción traducible: series × reps, tiempo, rounds × duración y descanso. */
export function prescription(e: PlanExerciseDto): TextPart[] {
  const parts: TextPart[] = [];
  if (e.rounds) {
    parts.push(
      e.seconds
        ? {
            key: 'plan.rx.roundsTime',
            params: { rounds: e.rounds, time: formatSeconds(e.seconds) },
          }
        : { key: 'plan.rx.rounds', params: { rounds: e.rounds } },
    );
  } else if (e.reps) {
    parts.push(
      e.sets
        ? { key: 'plan.rx.setsReps', params: { sets: e.sets, reps: e.reps } }
        : { key: 'plan.rx.reps', params: { reps: e.reps } },
    );
  } else if (e.seconds) {
    parts.push(
      e.sets
        ? { key: 'plan.rx.setsTime', params: { sets: e.sets, time: formatSeconds(e.seconds) } }
        : { key: 'plan.rx.time', params: { time: formatSeconds(e.seconds) } },
    );
  } else if (e.sets) {
    parts.push({ key: 'plan.rx.sets', params: { sets: e.sets } });
  }
  if (e.restSec) parts.push({ key: 'plan.rx.rest', params: { time: formatSeconds(e.restSec) } });
  return parts;
}

export interface SessionCard {
  session: PlanSessionDto;
  exerciseCount: number;
  minutes: number;
  isToday: boolean;
}

/** Tarjetas de la semana ordenadas de lunes a domingo, marcando la de hoy. */
export function weekCards(sessions: readonly PlanSessionDto[], today: Date): SessionCard[] {
  const wd = isoWeekday(today);
  return [...sessions]
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((session) => ({
      session,
      exerciseCount: session.exercises.length,
      minutes: estimateSessionMinutes(session),
      isToday: session.dayOfWeek === wd,
    }));
}

/** Configuración de temporizador sugerida a partir del primer ejercicio por rounds de la sesión. */
export function suggestedTimer(s: PlanSessionDto | null): {
  roundSec: number;
  restSec: number;
  rounds: number;
} {
  const e = s?.exercises.find((x) => x.rounds);
  return {
    roundSec: e?.seconds ?? 180,
    restSec: e?.restSec ?? 60,
    rounds: e?.rounds ?? 3,
  };
}
