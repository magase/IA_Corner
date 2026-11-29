import { describe, expect, it } from 'vitest';
import {
  categoryColor,
  disclaimerKind,
  evidenceColor,
  formatDate,
  isWikiCategory,
  safeSources,
  sourceHost,
  wadaColor,
} from './wiki-view';

const facts = {
  evidenceLevel: 'STRONG' as const,
  wadaStatus: 'PERMITTED' as const,
  whatItIs: '',
  purpose: '',
  dosage: '',
  timing: '',
  sideEffects: '',
};

describe('wiki view helpers', () => {
  it('picks the right health disclaimer', () => {
    // Suplementos y nutrición: SIEMPRE con aviso, aunque la API no lo marque.
    expect(
      disclaimerKind({
        requiresHealthDisclaimer: false,
        supplement: facts,
        category: 'SUPPLEMENT',
      }),
    ).toBe('supplement');
    expect(
      disclaimerKind({ requiresHealthDisclaimer: false, supplement: null, category: 'HYDRATION' }),
    ).toBe('nutrition');
    expect(
      disclaimerKind({
        requiresHealthDisclaimer: false,
        supplement: null,
        category: 'TRAINING_CONCEPT',
      }),
    ).toBeNull();
    expect(
      disclaimerKind({
        requiresHealthDisclaimer: true,
        supplement: null,
        category: 'TRAINING_CONCEPT',
      }),
    ).toBe('nutrition');
    expect(
      disclaimerKind({ requiresHealthDisclaimer: true, supplement: facts, category: 'SUPPLEMENT' }),
    ).toBe('supplement');
    expect(
      disclaimerKind({ requiresHealthDisclaimer: true, supplement: null, category: 'SUPPLEMENT' }),
    ).toBe('supplement');
    expect(
      disclaimerKind({ requiresHealthDisclaimer: true, supplement: null, category: 'HYDRATION' }),
    ).toBe('nutrition');
  });

  it('keeps only http(s) sources', () => {
    const sources = [
      { title: 'ok', url: 'https://pubmed.ncbi.nlm.nih.gov/1' },
      { title: 'js', url: 'javascript:alert(1)' },
      { title: 'bad', url: 'not a url' },
    ];
    expect(safeSources(sources).map((s) => s.title)).toEqual(['ok']);
  });

  it('extracts a readable host', () => {
    expect(sourceHost('https://www.wada-ama.org/en/x')).toBe('wada-ama.org');
    expect(sourceHost('nope')).toBe('');
  });

  it('maps badge colors', () => {
    expect(evidenceColor('STRONG')).toBe('tertiary');
    expect(evidenceColor('INSUFFICIENT')).toBe('dark');
    expect(wadaColor('PROHIBITED')).toBe('primary');
    expect(wadaColor('CHECK_PRODUCT')).toBe('secondary');
    expect(categoryColor('SUPPLEMENT')).toBe('secondary');
  });

  it('validates categories and formats dates', () => {
    expect(isWikiCategory('HYDRATION')).toBe(true);
    expect(isWikiCategory('ALL')).toBe(false);
    expect(formatDate('2026-01-15T10:00:00Z', 'en')).toMatch(/2026/);
    expect(formatDate('garbage', 'es')).toBeNull();
    expect(formatDate(null, 'es')).toBeNull();
  });
});
