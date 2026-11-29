import { describe, expect, it } from 'vitest';
import { PAYWALL_REASONS, PREMIUM_FEATURES, resolveReason } from './premium.features';

describe('premium reasons', () => {
  it('highlights a known feature reason', () => {
    expect(resolveReason('ROUND_TIMER')).toEqual({
      reason: 'ROUND_TIMER',
      featureId: 'ROUND_TIMER',
    });
  });

  it('shows non-feature reasons without highlighting a feature', () => {
    expect(resolveReason('WORKOUT_LOG_LIMIT')).toEqual({
      reason: 'WORKOUT_LOG_LIMIT',
      featureId: null,
    });
  });

  it('ignores empty, default and unknown reasons', () => {
    expect(resolveReason(null)).toBeNull();
    expect(resolveReason('')).toBeNull();
    expect(resolveReason('DEFAULT')).toBeNull();
    expect(resolveReason('<script>')).toBeNull();
  });

  it('covers every premium feature and add-on', () => {
    expect(PREMIUM_FEATURES.filter((f) => f.addOn).map((f) => f.id)).toEqual([
      'RECIPES',
      'FOOD_LOG',
    ]);
    expect(PAYWALL_REASONS).toContain('MACRO_CALCULATOR');
  });
});
