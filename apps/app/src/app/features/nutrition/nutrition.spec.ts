import { TestBed } from '@angular/core/testing';
import type { NutritionPlanDto } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { PlansApi } from '../../core/api/corner-api';
import { LanguageService } from '../../core/i18n/language.service';
import { PaywallService } from '../../core/paywall/paywall.service';
import { signal } from '@angular/core';
import { NutritionStore } from './nutrition.store';
import { classifyError, formatParams, macroViews, toNutritionView } from './nutrition.view-model';

const plan: NutritionPlanDto = {
  kind: 'GENERAL',
  goal: 'CONDITIONING',
  guidelines: [
    { code: 'PROTEIN_RANGE', params: { min: 1.6, max: 2.2, unit: 'g/kg' } },
    { code: 'SLEEP', params: { hours: '7-9' } },
    { code: 'UNKNOWN_CODE', params: {} },
  ],
  menu: { title: 'Día tipo', content: { DINNER: ['Pescado'], BREAKFAST: ['Avena'], OTHER: ['x'] } },
  supplements: [
    { slug: 'creatina-monohidrato', title: 'Creatina', reason: 'STRENGTH_AND_REPEATED_EFFORTS' },
    { slug: 'otro', title: 'Otro', reason: 'NOPE' },
  ],
  targets: null,
  createdAt: '2026-01-10T10:00:00.000Z',
} as unknown as NutritionPlanDto;

const err = (status: number, reason: string | null) => new ApiError(status, 'X', reason, null, 'x');

describe('nutrition view-model', () => {
  it('classifies load errors', () => {
    expect(classifyError(err(404, 'NUTRITION_PLAN_NOT_FOUND'))).toBe('missing');
    expect(classifyError(err(403, 'HEALTH_CONSENT_REQUIRED'))).toBe('onboarding');
    expect(classifyError(err(404, 'PROFILE_NOT_FOUND'))).toBe('onboarding');
    expect(classifyError(err(402, 'MACRO_CALCULATOR'))).toBe('premium');
    expect(classifyError(err(500, null))).toBe('error');
  });

  it('formats numeric params by locale and ranges with an en dash', () => {
    expect(formatParams({ min: 1.6, hours: '7-9', unit: 'g/kg' }, 'es')).toEqual({
      min: '1,6',
      hours: '7–9',
      unit: 'g/kg',
    });
    expect(formatParams({ min: 1.6 }, 'en')).toEqual({ min: '1.6' });
  });

  it('maps a plan to translatable keys, ordering menu sections', () => {
    const v = toNutritionView(plan, 'es');
    expect(v.goalKey).toBe('domain.goal.CONDITIONING');
    expect(v.guidelines.map((g) => g.code)).toEqual(['PROTEIN_RANGE', 'SLEEP']);
    expect(v.guidelines[0].textKey).toBe('nutrition.guidelines.codes.PROTEIN_RANGE.text');
    expect(v.menu?.sections.map((s) => s.code)).toEqual(['BREAKFAST', 'DINNER']);
    expect(v.supplements[0]).toEqual({
      slug: 'creatina-monohidrato',
      title: 'Creatina',
      reasonKey: 'nutrition.supplements.reasons.STRENGTH_AND_REPEATED_EFFORTS',
      link: ['/tabs/wiki', 'creatina-monohidrato'],
    });
    expect(v.supplements[1].reasonKey).toBeNull();
    expect(v.targets).toBeNull();
  });

  it('computes macro percentages from kcal', () => {
    const m = macroViews({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 66 } as never);
    expect(m.map((x) => x.pct)).toEqual([30, 40, 30]);
  });
});

describe('NutritionStore', () => {
  let api: { nutrition: ReturnType<typeof vi.fn>; generateNutrition: ReturnType<typeof vi.fn> };
  let features: Set<string>;
  let paywall: PaywallService;
  let store: NutritionStore;

  beforeEach(() => {
    features = new Set();
    api = { nutrition: vi.fn(), generateNutrition: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        NutritionStore,
        { provide: PlansApi, useValue: api },
        {
          provide: MeStore,
          useValue: {
            features: () => features,
            has: (f: string) => features.has(f),
            ensure: vi.fn().mockResolvedValue(null),
          },
        },
        { provide: LanguageService, useValue: { current: signal('es') } },
      ],
    });
    paywall = TestBed.inject(PaywallService);
    store = TestBed.inject(NutritionStore);
  });

  it('shows the generate CTA when there is no plan', async () => {
    api.nutrition.mockRejectedValue(err(404, 'NUTRITION_PLAN_NOT_FOUND'));
    await store.load();
    expect(store.state().status).toBe('missing');
    api.generateNutrition.mockResolvedValue(plan);
    expect(await store.generate()).toBe('ok');
    expect(api.generateNutrition).toHaveBeenCalledWith('GENERAL');
    expect(store.view()?.guidelines.length).toBe(2);
  });

  it('sends the user to onboarding without consent', async () => {
    api.nutrition.mockRejectedValue(err(403, 'HEALTH_CONSENT_REQUIRED'));
    await store.load();
    expect(store.state().status).toBe('onboarding');
  });

  it('opens the paywall instead of calling the API when the calculator is locked', async () => {
    const open = vi.spyOn(paywall, 'open');
    expect(await store.calculate()).toBe('premium');
    expect(open).toHaveBeenCalledWith('MACRO_CALCULATOR');
    expect(api.generateNutrition).not.toHaveBeenCalled();
  });

  it('calculates macros for premium users', async () => {
    features.add('MACRO_CALCULATOR');
    api.generateNutrition.mockResolvedValue({ ...plan, kind: 'CALCULATED' });
    expect(await store.calculate()).toBe('ok');
    expect(api.generateNutrition).toHaveBeenCalledWith('CALCULATED');
  });

  it('keeps the plan on screen when a regeneration fails', async () => {
    api.nutrition.mockResolvedValue(plan);
    await store.load();
    api.generateNutrition.mockRejectedValue(err(500, null));
    expect(await store.generate()).toBe('error');
    expect(store.state().status).toBe('ready');
    expect(store.actionError()?.status).toBe(500);
  });
});
