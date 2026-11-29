import { ComponentRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { WikiArticleDto } from '@corner/shared';
import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi } from '../../core/api/corner-api';
import { WikiArticlePage } from './wiki-article.page';

const base: WikiArticleDto = {
  slug: 'creatina',
  category: 'SUPPLEMENT',
  title: 'Creatina',
  summary: 'Resumen',
  locale: 'es',
  body: '## Qué es\n\nTexto <img src=x onerror=alert(1)>',
  sources: [
    { title: 'Estudio', url: 'https://example.org/a' },
    { title: 'Malo', url: 'javascript:alert(1)' },
  ],
  related: [{ slug: 'proteina', category: 'MACRONUTRIENT', title: 'Proteína', summary: 'P' }],
  supplement: {
    evidenceLevel: 'STRONG',
    wadaStatus: 'PERMITTED',
    whatItIs: 'Compuesto',
    purpose: 'Fuerza',
    dosage: '3-5 g',
    timing: 'Diario',
    sideEffects: 'Retención de agua',
  },
  requiresHealthDisclaimer: true,
  updatedAt: '2026-01-01T00:00:00Z',
};

async function render(article: WikiArticleDto): Promise<HTMLElement> {
  const article$ = vi.fn().mockResolvedValue(article);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideTranslateService(),
      { provide: CatalogApi, useValue: { article: article$ } },
    ],
  });
  const fixture = TestBed.createComponent(WikiArticlePage);
  (fixture.componentRef as ComponentRef<WikiArticlePage>).setInput('slug', article.slug);
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  expect(article$).toHaveBeenCalledWith(article.slug);
  return fixture.nativeElement as HTMLElement;
}

describe('WikiArticlePage', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('renders a supplement article with facts, safe body, sources and related links', async () => {
    const el = await render(base);
    const disclaimer = el.querySelector('corner-health-disclaimer');
    expect(disclaimer?.textContent).toContain('common.disclaimer.supplement');
    expect(el.querySelector('.facts')?.textContent).toContain('3-5 g');
    expect(el.querySelector('.body h3')?.textContent).toBe('Qué es');
    expect(el.querySelector('.body img')).toBeNull();
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.sources a')];
    expect(links).toHaveLength(1);
    expect(links[0]?.target).toBe('_blank');
    expect(links[0]?.rel).toContain('noopener');
    expect(el.querySelector('.related ion-item')?.textContent).toContain('Proteína');
  });

  it('shows the nutrition disclaimer for non-supplement articles that require it', async () => {
    const el = await render({ ...base, category: 'HYDRATION', supplement: null });
    expect(el.querySelector('corner-health-disclaimer')?.textContent).toContain(
      'common.disclaimer.nutrition',
    );
    expect(el.querySelector('.facts')).toBeNull();
  });

  it('omits the disclaimer when not required', async () => {
    const el = await render({
      ...base,
      category: 'TRAINING_CONCEPT',
      supplement: null,
      requiresHealthDisclaimer: false,
    });
    expect(el.querySelector('corner-health-disclaimer')).toBeNull();
  });
});
