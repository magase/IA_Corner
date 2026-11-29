export interface TimerConfig {
  roundSec: number;
  restSec: number;
  rounds: number;
}

export type TimerPhase = 'ready' | 'work' | 'rest' | 'done';

export interface TimerState {
  phase: TimerPhase;
  round: number;
  remaining: number;
}

export const TIMER_LIMITS = {
  roundSec: { min: 10, max: 1800 },
  restSec: { min: 0, max: 600 },
  rounds: { min: 1, max: 50 },
} as const;

export function isValidConfig(c: TimerConfig): boolean {
  return (Object.keys(TIMER_LIMITS) as (keyof TimerConfig)[]).every((k) => {
    const v = c[k];
    return Number.isInteger(v) && v >= TIMER_LIMITS[k].min && v <= TIMER_LIMITS[k].max;
  });
}

export function initialState(c: TimerConfig): TimerState {
  return { phase: 'ready', round: 1, remaining: c.roundSec };
}

/** Avanza un segundo. Al acabar un round pasa al descanso (si hay) y después al siguiente round. */
export function tick(s: TimerState, c: TimerConfig): TimerState {
  if (s.phase === 'done') return s;
  const phase = s.phase === 'ready' ? 'work' : s.phase;
  if (s.remaining > 1) return { ...s, phase, remaining: s.remaining - 1 };
  if (phase === 'work') {
    if (s.round >= c.rounds) return { phase: 'done', round: s.round, remaining: 0 };
    if (c.restSec > 0) return { phase: 'rest', round: s.round, remaining: c.restSec };
    return { phase: 'work', round: s.round + 1, remaining: c.roundSec };
  }
  return { phase: 'work', round: s.round + 1, remaining: c.roundSec };
}

/** Tiempo total del entrenamiento en segundos. */
export function totalSeconds(c: TimerConfig): number {
  return c.rounds * c.roundSec + Math.max(0, c.rounds - 1) * c.restSec;
}

/** 75 → "01:15". */
export function clock(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${String(m).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}
