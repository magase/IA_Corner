import { TestBed } from '@angular/core/testing';
import type { TrainingPlanDto } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api/api-error';
import { PlansApi } from '../../core/api/corner-api';
import { classifyPlanError, PlanStore } from './plan.store';

const plan: TrainingPlanDto = {
  id: 'p1',
  source: 'TEMPLATE',
  name: 'CONDITIONING_4D',
  goal: 'CONDITIONING',
  startsOn: '2026-11-23',
  createdAt: '2026-11-23T10:00:00Z',
  sessions: [{ id: 's1', dayOfWeek: 1, focus: 'POWER', exercises: [] }],
};

const err = (status: number, reason: string | null) => new ApiError(status, 'X', reason, null, 'x');

describe('PlanStore', () => {
  const api = { training: vi.fn(), generateTraining: vi.fn() };
  let store: PlanStore;

  beforeEach(() => {
    api.training.mockReset();
    api.generateTraining.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: PlansApi, useValue: api }] });
    store = TestBed.inject(PlanStore);
  });

  it('classifies errors', () => {
    expect(classifyPlanError(err(409, 'HEALTH_CONSENT_REQUIRED'))).toBe('onboarding');
    expect(classifyPlanError(err(404, 'PROFILE_NOT_FOUND'))).toBe('onboarding');
    expect(classifyPlanError(err(404, 'PLAN_NOT_FOUND'))).toBe('generate');
    expect(classifyPlanError(err(500, null))).toBe('error');
  });

  it('loads and caches the plan', async () => {
    api.training.mockResolvedValue(plan);
    await store.load();
    await store.load();
    expect(api.training).toHaveBeenCalledTimes(1);
    expect(store.session('s1')?.focus).toBe('POWER');
    await store.load(true);
    expect(api.training).toHaveBeenCalledTimes(2);
  });

  it('flags PLAN_NOT_FOUND as generate and then generates a template plan', async () => {
    api.training.mockRejectedValue(err(404, 'PLAN_NOT_FOUND'));
    await expect(store.load()).rejects.toBeInstanceOf(ApiError);
    expect(store.issue()).toBe('generate');
    api.generateTraining.mockResolvedValue(plan);
    await store.generate();
    expect(api.generateTraining).toHaveBeenCalledWith({ mode: 'TEMPLATE' });
    expect(store.issue()).toBeNull();
    expect(store.plan()).toEqual(plan);
  });

  it('keeps the cached plan on a 402 when generating with AI', async () => {
    api.training.mockResolvedValue(plan);
    await store.load();
    api.generateTraining.mockRejectedValue(err(402, 'PREMIUM_REQUIRED'));
    await expect(store.generate('más cardio')).rejects.toBeInstanceOf(ApiError);
    expect(api.generateTraining).toHaveBeenCalledWith({
      mode: 'AI',
      request: 'más cardio',
      consentToAiProcessing: true,
    });
    expect(store.plan()).toEqual(plan);
  });
});
