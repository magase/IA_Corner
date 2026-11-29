import {
  WikiCategories,
  type EvidenceLevel,
  type WadaStatus,
  type WikiArticleDto,
  type WikiCategory,
} from '@corner/shared';

export type DisclaimerKind = 'supplement' | 'nutrition';

const NUTRITION_CATEGORIES: ReadonlySet<WikiCategory> = new Set([
  'MACRONUTRIENT',
  'MICRONUTRIENT',
  'HYDRATION',
]);

/** Tipo de aviso sanitario que exige el artículo (null si no lo exige). */
export function disclaimerKind(
  a: Pick<WikiArticleDto, 'requiresHealthDisclaimer' | 'supplement' | 'category'>,
): DisclaimerKind | null {
  // Suplementos y nutrición llevan SIEMPRE el aviso; el resto, si la API lo pide.
  if (a.supplement || a.category === 'SUPPLEMENT') return 'supplement';
  if (NUTRITION_CATEGORIES.has(a.category)) return 'nutrition';
  return a.requiresHealthDisclaimer ? 'nutrition' : null;
}

/** Solo enlaces http(s) válidos: nada de javascript:, data:, etc. */
export function safeSources(sources: WikiArticleDto['sources']): WikiArticleDto['sources'] {
  return sources.filter((s) => {
    try {
      const u = new URL(s.url);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  });
}

/** Dominio legible de una fuente (p. ej. "pubmed.ncbi.nlm.nih.gov"). */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function evidenceColor(level: EvidenceLevel): string {
  switch (level) {
    case 'STRONG':
      return 'tertiary';
    case 'MODERATE':
      return 'secondary';
    case 'LIMITED':
      return 'medium';
    default:
      return 'dark';
  }
}

export function wadaColor(status: WadaStatus): string {
  switch (status) {
    case 'PERMITTED':
      return 'tertiary';
    case 'PROHIBITED':
      return 'primary';
    case 'MONITORED':
      return 'medium';
    default:
      return 'secondary';
  }
}

export function isWikiCategory(v: unknown): v is WikiCategory {
  return typeof v === 'string' && (WikiCategories as readonly string[]).includes(v);
}

/** Color del chip de categoría ("warning" queda reservado a premium). */
export function categoryColor(c: WikiCategory): string {
  switch (c) {
    case 'SUPPLEMENT':
      return 'secondary';
    case 'TRAINING_CONCEPT':
      return 'primary';
    default:
      return 'tertiary';
  }
}

/** Fecha legible en el idioma actual (null si no es válida). */
export function formatDate(iso: string | null | undefined, locale: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(d);
}
