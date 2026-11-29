import type { Feature } from '@corner/shared';

export interface PremiumFeatureItem {
  id: Feature;
  icon: string;
  addOn: boolean;
}

/** Funciones que se muestran en la página premium (orden de presentación). */
export const PREMIUM_FEATURES: readonly PremiumFeatureItem[] = [
  { id: 'AI_PERSONALIZED_PLAN', icon: 'sparkles', addOn: false },
  { id: 'ROUND_TIMER', icon: 'timer', addOn: false },
  { id: 'CALENDAR', icon: 'calendar', addOn: false },
  { id: 'BODY_METRICS', icon: 'body', addOn: false },
  { id: 'MACRO_CALCULATOR', icon: 'calculator', addOn: false },
  { id: 'MEAL_PLAN', icon: 'restaurant', addOn: false },
  { id: 'DIET_RESTRICTIONS', icon: 'leaf', addOn: false },
  { id: 'RECIPES', icon: 'book', addOn: true },
  { id: 'FOOD_LOG', icon: 'nutrition', addOn: true },
];

/** Motivos con texto propio en premium.reasons.<REASON>. */
export const PAYWALL_REASONS = [
  'DEFAULT',
  'WORKOUT_LOG_LIMIT',
  ...PREMIUM_FEATURES.map((f) => f.id),
] as const;

export interface ReasonView {
  reason: string;
  /** Función de la lista a resaltar (null si el motivo no es una función concreta). */
  featureId: Feature | null;
}

/** Normaliza el ?reason de la URL: desconocido o vacío → null (no se resalta nada). */
export function resolveReason(raw: string | null | undefined): ReasonView | null {
  if (!raw || raw === 'DEFAULT') return null;
  if (!(PAYWALL_REASONS as readonly string[]).includes(raw)) return null;
  const feature = PREMIUM_FEATURES.find((f) => f.id === raw);
  return { reason: raw, featureId: feature?.id ?? null };
}
