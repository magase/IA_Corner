import { describe, expect, it } from 'vitest';
import enNutrition from '../../../../public/i18n/en/nutrition.json';
import enPremium from '../../../../public/i18n/en/premium.json';
import enSettings from '../../../../public/i18n/en/settings.json';
import esNutrition from '../../../../public/i18n/es/nutrition.json';
import esPremium from '../../../../public/i18n/es/premium.json';
import esSettings from '../../../../public/i18n/es/settings.json';
import {
  GUIDELINE_CODES,
  MENU_SECTIONS,
  SUPPLEMENT_REASONS,
} from '../nutrition/nutrition.view-model';
import { PAYWALL_REASONS, PREMIUM_FEATURES } from '../premium/premium.features';

type Tree = { [k: string]: string | Tree };

function keys(t: Tree, prefix = ''): string[] {
  return Object.entries(t).flatMap(([k, v]) =>
    typeof v === 'string' ? [prefix + k] : keys(v, `${prefix}${k}.`),
  );
}

function get(t: Tree, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Tree | undefined)?.[k], t);
}

describe('i18n nutrition / settings / premium', () => {
  const pairs: [Tree, Tree][] = [
    [esNutrition, enNutrition],
    [esSettings, enSettings],
    [esPremium, enPremium],
  ];

  it('has the same keys in es and en', () => {
    for (const [es, en] of pairs) expect(keys(es).sort()).toEqual(keys(en).sort());
  });

  it('translates every API code', () => {
    const required = [
      ...GUIDELINE_CODES.flatMap((c) => [
        `nutrition.guidelines.codes.${c}.title`,
        `nutrition.guidelines.codes.${c}.text`,
      ]),
      ...MENU_SECTIONS.map((c) => `nutrition.menu.sections.${c}`),
      ...SUPPLEMENT_REASONS.map((c) => `nutrition.supplements.reasons.${c}`),
    ];
    for (const k of required) expect(typeof get(esNutrition, k), k).toBe('string');
  });

  it('has every paywall reason and feature text', () => {
    const required = [
      'premium.sheet.title',
      'premium.sheet.cta',
      ...PAYWALL_REASONS.map((r) => `premium.reasons.${r}`),
      ...PREMIUM_FEATURES.map((f) => `premium.features.${f.id}.title`),
    ];
    for (const k of required) expect(typeof get(esPremium, k), k).toBe('string');
  });
});
