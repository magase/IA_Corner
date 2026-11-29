import { describe, expect, it } from 'vitest';
import { defaultItems, difficultyColor, equipmentIcon, formatDuration } from './exercise-view';

describe('exercise view helpers', () => {
  it('lists only the present recommended defaults', () => {
    expect(defaultItems({ sets: 3, reps: '8-10', seconds: null, restSec: 90 })).toEqual([
      { key: 'exercises.detail.defaults.sets', params: { value: 3 } },
      { key: 'exercises.detail.defaults.reps', params: { value: '8-10' } },
      { key: 'exercises.detail.defaults.rest', params: { value: '1:30 min' } },
    ]);
    expect(defaultItems({ sets: null, reps: null, seconds: null, restSec: null })).toEqual([]);
  });

  it('formats durations', () => {
    expect(formatDuration(45)).toEqual({ value: '45 s' });
    expect(formatDuration(120)).toEqual({ value: '2 min' });
    expect(formatDuration(65)).toEqual({ value: '1:05 min' });
    expect(formatDuration(-3)).toEqual({ value: '0 s' });
  });

  it('maps equipment to kebab-case ionicon names', () => {
    expect(equipmentIcon('PULL_UP_BAR')).toBe('reorder-two');
    expect(equipmentIcon('NONE')).toBe('body');
  });

  it('colors difficulty', () => {
    expect(difficultyColor('BEGINNER')).toBe('tertiary');
    expect(difficultyColor('ADVANCED')).toBe('primary');
  });
});
