import { describe, expect, it } from 'vitest';
import {
  clock,
  initialState,
  isValidConfig,
  tick,
  totalSeconds,
  type TimerState,
} from './round-timer.engine';

const cfg = { roundSec: 2, restSec: 1, rounds: 2 };

describe('round timer engine', () => {
  it('validates the config ranges', () => {
    expect(isValidConfig({ roundSec: 180, restSec: 60, rounds: 3 })).toBe(true);
    expect(isValidConfig({ roundSec: 5, restSec: 60, rounds: 3 })).toBe(false);
    expect(isValidConfig({ roundSec: 180, restSec: 0, rounds: 3 })).toBe(true);
    expect(isValidConfig({ roundSec: 180, restSec: 60, rounds: 51 })).toBe(false);
    expect(isValidConfig({ roundSec: 180.5, restSec: 60, rounds: 3 })).toBe(false);
  });

  it('runs work → rest → work → done', () => {
    let s: TimerState = initialState(cfg);
    const phases: string[] = [];
    for (let i = 0; i < 6; i++) {
      s = tick(s, cfg);
      phases.push(`${s.phase}${s.round}:${s.remaining}`);
    }
    expect(phases).toEqual(['work1:1', 'rest1:1', 'work2:2', 'work2:1', 'done2:0', 'done2:0']);
  });

  it('skips rest when rest is 0', () => {
    const c = { roundSec: 1, restSec: 0, rounds: 2 };
    const s = tick(initialState(c), c);
    expect(s).toEqual({ phase: 'work', round: 2, remaining: 1 });
  });

  it('computes total time and clock', () => {
    expect(totalSeconds({ roundSec: 180, restSec: 60, rounds: 3 })).toBe(660);
    expect(clock(75)).toBe('01:15');
  });
});
