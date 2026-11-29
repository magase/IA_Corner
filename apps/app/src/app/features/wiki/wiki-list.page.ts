import { Component, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WikiCategories, type WikiCategory } from '@corner/shared';
import { IonChip } from '@ionic/angular/ion-chip';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonRefresher } from '@ionic/angular/ion-refresher';
import { IonRefresherContent } from '@ionic/angular/ion-refresher-content';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { WikiListStore } from './wiki-list.store';
import { categoryColor, isWikiCategory } from './wiki-view';

const ALL = 'ALL';

type ValueEvent = CustomEvent<{ value?: unknown }>;

/** Wiki (/tabs/wiki): artículos por categoría con búsqueda. */
@Component({
  selector: 'corner-wiki-list',
  providers: [WikiListStore],
  imports: [
    RouterLink,
    IonRouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonList,
    IonItem,
    IonLabel,
    IonChip,
    IonRefresher,
    IonRefresherContent,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ 'wiki.title' | translate }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar
          [debounce]="350"
          [value]="store.q()"
          [placeholder]="'wiki.list.searchPlaceholder' | translate"
          [attr.aria-label]="'wiki.list.searchLabel' | translate"
          (ionInput)="onSearch($event)"
        />
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment
          [scrollable]="true"
          [value]="store.category() ?? ALL"
          [attr.aria-label]="'wiki.list.categoryLabel' | translate"
          (ionChange)="onCategory($event)"
        >
          <ion-segment-button [value]="ALL">
            <ion-label>{{ 'wiki.list.all' | translate }}</ion-label>
          </ion-segment-button>
          @for (c of categories; track c) {
            <ion-segment-button [value]="c">
              <ion-label>{{ 'domain.wikiCategory.' + c | translate }}</ion-label>
            </ion-segment-button>
          }
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (store.loading() && !store.items().length) {
        <corner-loading />
      } @else if (store.error()) {
        <corner-error [error]="store.error()" (retry)="store.load()" />
      } @else if (!store.items().length) {
        <corner-empty>
          <p>{{ (store.q().trim() ? 'wiki.list.emptySearch' : 'wiki.list.empty') | translate }}</p>
        </corner-empty>
      } @else {
        <p class="count" aria-live="polite">
          {{ 'wiki.list.results' | translate: { count: store.items().length } }}
        </p>
        <ion-list lines="full">
          @for (a of store.items(); track a.slug) {
            <ion-item button [detail]="true" [routerLink]="['/tabs/wiki', a.slug]">
              <ion-label class="article">
                <ion-chip [color]="categoryColor(a.category)" [outline]="true">
                  {{ 'domain.wikiCategory.' + a.category | translate }}
                </ion-chip>
                <h2>{{ a.title }}</h2>
                <p>{{ a.summary }}</p>
              </ion-label>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
  styles: `
    .count {
      margin: 12px 16px 4px;
      color: var(--ion-color-medium);
      font-size: 0.85rem;
    }
    .article ion-chip {
      margin: 0 0 6px;
      height: 22px;
      font-size: 0.72rem;
    }
    .article h2 {
      font-weight: 600;
      margin-bottom: 4px;
      white-space: normal;
    }
    .article p {
      white-space: normal;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `,
})
export class WikiListPage {
  protected readonly store = inject(WikiListStore);
  private readonly lang = inject(LanguageService);

  protected readonly ALL = ALL;
  protected readonly categories = WikiCategories;
  protected readonly categoryColor = categoryColor;

  constructor() {
    // Los artículos llegan traducidos por la API: recarga al cambiar de idioma.
    effect(() => {
      this.lang.current();
      untracked(() => void this.store.load());
    });
  }

  protected onSearch(ev: ValueEvent): void {
    const q = typeof ev.detail.value === 'string' ? ev.detail.value : '';
    void this.store.setQuery(q);
  }

  protected onCategory(ev: ValueEvent): void {
    const v = ev.detail.value;
    const category: WikiCategory | null = isWikiCategory(v) ? v : null;
    void this.store.setCategory(category);
  }

  protected async onRefresh(ev: CustomEvent): Promise<void> {
    await this.store.load();
    await (ev.target as HTMLIonRefresherElement | null)?.complete();
  }
}
