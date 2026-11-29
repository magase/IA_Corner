import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { WikiArticleDto } from '@corner/shared';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonCardHeader } from '@ionic/angular/ion-card-header';
import { IonCardTitle } from '@ionic/angular/ion-card-title';
import { IonChip } from '@ionic/angular/ion-chip';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { bookOutline, flask, openOutline, shieldCheckmark } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi } from '../../core/api/corner-api';
import { LanguageService } from '../../core/i18n/language.service';
import { HealthDisclaimer } from '../../shared/components/health-disclaimer';
import { ErrorView, LoadingView } from '../../shared/components/state-views';
import { renderMarkdown } from './markdown';
import {
  categoryColor,
  disclaimerKind,
  evidenceColor,
  formatDate,
  safeSources,
  sourceHost,
  wadaColor,
} from './wiki-view';

/** Artículo de la wiki (/tabs/wiki/:slug). Enlazable desde otras features por slug. */
@Component({
  selector: 'corner-wiki-article',
  imports: [
    RouterLink,
    IonRouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonChip,
    IonBadge,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    TranslatePipe,
    LoadingView,
    ErrorView,
    HealthDisclaimer,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/wiki" [text]="'common.actions.back' | translate" />
        </ion-buttons>
        <ion-title>{{ article()?.title ?? ('wiki.article.title' | translate) }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      @if (loading()) {
        <corner-loading />
      } @else if (error()) {
        <corner-error [error]="error()" (retry)="load()" />
      } @else if (article(); as a) {
        <article>
          <header>
            <ion-chip [color]="categoryColor(a.category)" [outline]="true">
              {{ 'domain.wikiCategory.' + a.category | translate }}
            </ion-chip>
            <h1>{{ a.title }}</h1>
            <p class="summary">{{ a.summary }}</p>
            @if (updated(); as date) {
              <p class="updated">{{ 'wiki.article.updated' | translate: { date } }}</p>
            }
          </header>

          @if (disclaimer(); as kind) {
            <corner-health-disclaimer [kind]="kind" />
          }

          @if (a.supplement; as s) {
            <ion-card class="facts">
              <ion-card-header>
                <ion-card-title>
                  <ion-icon name="flask" aria-hidden="true" />
                  {{ 'wiki.supplement.title' | translate }}
                </ion-card-title>
              </ion-card-header>
              <ion-card-content>
                <div class="badges">
                  <div class="badge-row">
                    <span class="badge-label">{{ 'wiki.supplement.evidence' | translate }}</span>
                    <ion-badge [color]="evidenceColor(s.evidenceLevel)">
                      {{ 'domain.evidence.' + s.evidenceLevel | translate }}
                    </ion-badge>
                  </div>
                  <div class="badge-row">
                    <span class="badge-label">
                      <ion-icon name="shield-checkmark" aria-hidden="true" />
                      {{ 'wiki.supplement.wada' | translate }}
                    </span>
                    <ion-badge [color]="wadaColor(s.wadaStatus)">
                      {{ 'domain.wada.' + s.wadaStatus | translate }}
                    </ion-badge>
                  </div>
                </div>
                <dl>
                  @for (f of factRows(); track f.key) {
                    @if (f.value) {
                      <dt>{{ f.key | translate }}</dt>
                      <dd>{{ f.value }}</dd>
                    }
                  }
                </dl>
              </ion-card-content>
            </ion-card>
          }

          <div class="body" [innerHTML]="html()"></div>

          @if (sources().length) {
            <section>
              <h2>{{ 'wiki.article.sources' | translate }}</h2>
              <ol class="sources">
                @for (src of sources(); track src.url) {
                  <li>
                    <a [href]="src.url" target="_blank" rel="noopener noreferrer">
                      {{ src.title }}
                      <ion-icon name="open-outline" aria-hidden="true" />
                      <span class="sr-only">{{ 'wiki.article.opensNewTab' | translate }}</span>
                    </a>
                    @if (host(src.url); as h) {
                      <span class="host">{{ h }}</span>
                    }
                  </li>
                }
              </ol>
            </section>
          }

          @if (a.related.length) {
            <section>
              <h2>{{ 'wiki.article.related' | translate }}</h2>
              <ion-list lines="full" class="related">
                @for (r of a.related; track r.slug) {
                  <ion-item button [detail]="true" [routerLink]="['/tabs/wiki', r.slug]">
                    <ion-icon
                      slot="start"
                      name="book-outline"
                      color="tertiary"
                      aria-hidden="true"
                    />
                    <ion-label>
                      <h3>{{ r.title }}</h3>
                      <p>{{ r.summary }}</p>
                    </ion-label>
                  </ion-item>
                }
              </ion-list>
            </section>
          }
        </article>
      }
    </ion-content>
  `,
  styles: `
    header ion-chip {
      margin: 0;
    }
    h1 {
      font-size: 1.6rem;
      font-weight: 700;
      margin: 8px 0;
    }
    .summary {
      font-size: 1.05rem;
      line-height: 1.5;
      color: var(--ion-color-step-800, var(--ion-text-color));
      margin: 0 0 4px;
    }
    .updated {
      font-size: 0.8rem;
      color: var(--ion-color-medium);
      margin: 0;
    }
    .facts {
      margin: 16px 0;
      border: 1px solid rgba(var(--ion-color-secondary-rgb), 0.6);
    }
    .facts ion-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 1.1rem;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 24px;
      margin-bottom: 12px;
    }
    .badge-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .badge-label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
    }
    dl {
      margin: 0;
    }
    dt {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ion-color-medium);
      margin-top: 10px;
    }
    dd {
      margin: 2px 0 0;
      color: var(--ion-text-color);
      line-height: 1.45;
    }
    .body {
      line-height: 1.6;
      margin-top: 16px;
    }
    .body :is(h2, h3, h4) {
      margin: 20px 0 8px;
    }
    .body a {
      color: var(--ion-color-primary);
    }
    .body table {
      width: 100%;
      border-collapse: collapse;
    }
    .body :is(th, td) {
      border: 1px solid var(--ion-border-color);
      padding: 6px;
    }
    section {
      margin-top: 24px;
    }
    h2 {
      font-size: 1.1rem;
      font-weight: 600;
      margin: 0 0 8px;
    }
    .sources {
      padding-left: 20px;
      margin: 0;
    }
    .sources li {
      margin-bottom: 10px;
      line-height: 1.4;
    }
    .sources a {
      color: var(--ion-color-primary);
    }
    .sources ion-icon {
      vertical-align: middle;
      font-size: 0.9em;
    }
    .host {
      display: block;
      font-size: 0.75rem;
      color: var(--ion-color-medium);
    }
    .related {
      margin: 0 -16px;
    }
    .related h3 {
      font-weight: 600;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class WikiArticlePage {
  private readonly catalog = inject(CatalogApi);
  private readonly lang = inject(LanguageService);

  /** Parámetro de ruta (withComponentInputBinding). */
  readonly slug = input.required<string>();

  protected readonly article = signal<WikiArticleDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  /** HTML del cuerpo; Angular lo sanea al enlazarlo con [innerHTML]. */
  protected readonly html = computed(() => renderMarkdown(this.article()?.body));
  protected readonly disclaimer = computed(() => {
    const a = this.article();
    return a ? disclaimerKind(a) : null;
  });
  protected readonly updated = computed(() =>
    formatDate(this.article()?.updatedAt, this.lang.current()),
  );
  protected readonly sources = computed(() => safeSources(this.article()?.sources ?? []));
  protected readonly factRows = computed(() => {
    const s = this.article()?.supplement;
    if (!s) return [];
    return [
      { key: 'wiki.supplement.whatItIs', value: s.whatItIs },
      { key: 'wiki.supplement.purpose', value: s.purpose },
      { key: 'wiki.supplement.dosage', value: s.dosage },
      { key: 'wiki.supplement.timing', value: s.timing },
      { key: 'wiki.supplement.sideEffects', value: s.sideEffects },
    ];
  });

  protected readonly categoryColor = categoryColor;
  protected readonly evidenceColor = evidenceColor;
  protected readonly wadaColor = wadaColor;
  protected readonly host = sourceHost;

  private seq = 0;

  constructor() {
    addIcons({ flask, shieldCheckmark, openOutline, bookOutline });
    effect(() => {
      this.slug();
      this.lang.current();
      untracked(() => void this.load());
    });
  }

  async load(): Promise<void> {
    const seq = ++this.seq;
    this.loading.set(true);
    this.error.set(null);
    try {
      const a = await this.catalog.article(this.slug());
      if (seq === this.seq) this.article.set(a);
    } catch (err) {
      if (seq === this.seq) {
        this.article.set(null);
        this.error.set(ApiError.from(err));
      }
    } finally {
      if (seq === this.seq) this.loading.set(false);
    }
  }
}
