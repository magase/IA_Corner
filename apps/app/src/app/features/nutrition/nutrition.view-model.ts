import type { Locale, NutritionPlanDto, TrainingGoal } from '@corner/shared';
import type { ApiError } from '../../core/api/api-error';

/** Códigos de recomendación que la API puede devolver (domain/nutrition.ts → generalGuidelines). */
export const GUIDELINE_CODES = [
  'PROTEIN_RANGE',
  'PROTEIN_DISTRIBUTION',
  'PLATE_METHOD',
  'VEGETABLES_FRUIT',
  'HYDRATION_DAILY',
  'PRE_WORKOUT_MEAL',
  'POST_WORKOUT_MEAL',
  'SLEEP',
  'CARBS_HIGH_VOLUME',
  'MODERATE_DEFICIT_ONLY',
  'SLIGHT_SURPLUS',
] as const;

/** Orden de las secciones del menú orientativo. */
export const MENU_SECTIONS = [
  'BREAKFAST',
  'MID_MORNING',
  'LUNCH',
  'SNACK',
  'PRE_WORKOUT',
  'POST_WORKOUT',
  'DINNER',
  'HYDRATION',
] as const;

export const SUPPLEMENT_REASONS = [
  'STRENGTH_AND_REPEATED_EFFORTS',
  'ONLY_IF_DIET_IS_SHORT_ON_PROTEIN',
  'OPTIONAL_PERFORMANCE_CHECK_TOLERANCE',
  'LONG_OR_HOT_SESSIONS',
  'ONLY_IF_LOW_LEVELS_CONFIRMED',
] as const;

export interface GuidelineView {
  code: string;
  titleKey: string;
  textKey: string;
  params: Record<string, string>;
}

export interface MenuSectionView {
  code: string;
  labelKey: string;
  items: string[];
}

export interface SupplementView {
  slug: string;
  title: string;
  reasonKey: string | null;
  link: string[];
}

export interface MacroView {
  key: 'protein' | 'carbs' | 'fat';
  labelKey: string;
  grams: number;
  /** Porcentaje de las kcal totales (0-100, redondeado). */
  pct: number;
}

export interface NutritionView {
  kind: NutritionPlanDto['kind'];
  goal: TrainingGoal;
  goalKey: string;
  kindKey: string;
  guidelines: GuidelineView[];
  menu: { title: string; sections: MenuSectionView[] } | null;
  supplements: SupplementView[];
  targets: { kcal: string; macros: MacroView[] } | null;
  updatedAt: string;
}

/** Qué mostrar ante un error de carga o generación. */
export type LoadErrorKind = 'missing' | 'onboarding' | 'premium' | 'error';

export function classifyError(err: ApiError): LoadErrorKind {
  if (err.status === 402) return 'premium';
  switch (err.reason) {
    case 'NUTRITION_PLAN_NOT_FOUND':
    case 'PLAN_NOT_FOUND':
      return 'missing';
    case 'HEALTH_CONSENT_REQUIRED':
    case 'PROFILE_NOT_FOUND':
      return 'onboarding';
    default:
      return 'error';
  }
}

/** Números con el formato del idioma (1.6 → «1,6» en español) y rangos con raya. */
export function formatParams(
  params: Record<string, number | string>,
  locale: Locale,
): Record<string, string> {
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    out[k] = typeof v === 'number' ? nf.format(v) : v.replace(/^(\d+)-(\d+)$/, '$1–$2');
  }
  return out;
}

export function menuSections(content: Record<string, string[]>): MenuSectionView[] {
  const known = (MENU_SECTIONS as readonly string[]).filter((c) => content[c]?.length);
  return known.map((code) => ({
    code,
    labelKey: `nutrition.menu.sections.${code}`,
    items: content[code] ?? [],
  }));
}

export function macroViews(t: NonNullable<NutritionPlanDto['targets']>): MacroView[] {
  const kcalFrom = { protein: t.proteinG * 4, carbs: t.carbsG * 4, fat: t.fatG * 9 };
  const total = kcalFrom.protein + kcalFrom.carbs + kcalFrom.fat || 1;
  const grams = { protein: t.proteinG, carbs: t.carbsG, fat: t.fatG };
  return (['protein', 'carbs', 'fat'] as const).map((key) => ({
    key,
    labelKey: `nutrition.targets.${key}`,
    grams: grams[key],
    pct: Math.round((kcalFrom[key] / total) * 100),
  }));
}

export function toNutritionView(plan: NutritionPlanDto, locale: Locale): NutritionView {
  const known = new Set<string>(GUIDELINE_CODES);
  const reasons = new Set<string>(SUPPLEMENT_REASONS);
  return {
    kind: plan.kind,
    goal: plan.goal,
    goalKey: `domain.goal.${plan.goal}`,
    kindKey: `nutrition.kind.${plan.kind}`,
    guidelines: plan.guidelines
      .filter((g) => known.has(g.code))
      .map((g) => ({
        code: g.code,
        titleKey: `nutrition.guidelines.codes.${g.code}.title`,
        textKey: `nutrition.guidelines.codes.${g.code}.text`,
        params: formatParams(g.params, locale),
      })),
    menu: plan.menu ? { title: plan.menu.title, sections: menuSections(plan.menu.content) } : null,
    supplements: plan.supplements.map((s) => ({
      slug: s.slug,
      title: s.title,
      reasonKey: reasons.has(s.reason) ? `nutrition.supplements.reasons.${s.reason}` : null,
      link: ['/tabs/wiki', s.slug],
    })),
    targets: plan.targets
      ? {
          kcal: new Intl.NumberFormat(locale).format(plan.targets.kcal),
          macros: macroViews(plan.targets),
        }
      : null,
    updatedAt: new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
      new Date(plan.createdAt),
    ),
  };
}
