import { Component, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Difficulties, ExerciseCategories } from '@corner/shared';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonChip } from '@ionic/angular/ion-chip';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInfiniteScroll } from '@ionic/angular/ion-infinite-scroll';
import { IonInfiniteScrollContent } from '@ionic/angular/ion-infinite-scroll-content';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRefresher } from '@ionic/angular/ion-refresher';
import { IonRefresherContent } from '@ionic/angular/ion-refresher-content';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToggle } from '@ionic/angular/ion-toggle';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { informationCircle } from 'ionicons/icons';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { activeFilterCount, isCategory, isDifficulty } from './exercise-filters';
import { ExerciseListStore } from './exercise-list.store';
import { difficultyColor, equipmentIcon, EQUIPMENT_ICON_SET } from './exercise-view';

const ALL = 'ALL';

type ValueEvent = CustomEvent<{ value?: unknown }>;

/** Biblioteca de ejercicios: búsqueda, filtros y scroll infinito. */
@Component({
  selector: 'corner-exercise-list',
  providers: [ExerciseListStore],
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
    IonSelect,
    IonSelectOption,
    IonToggle,
    IonItem,
    IonLabel,
    IonList,
    IonChip,
    IonBadge,
    IonIcon,
    IonNote,
    IonButton,
    IonRefresher,
    IonRefresherContent,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ 'exercises.title' | translate }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar
          [debounce]="350"
          [value]="store.filters().q"
          [placeholder]="'exercises.list.searchPlaceholder' | translate"
          [attr.aria-label]="'exercises.list.searchLabel' | translate"
          (ionInput)="onSearch($event)"
        />
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment
          [scrollable]="true"
          [value]="store.filters().category ?? ALL"
          [attr.aria-label]="'exercises.list.categoryLabel' | translate"
          (ionChange)="onCategory($event)"
        >
          <ion-segment-button [value]="ALL">
            <ion-label>{{ 'exercises.list.all' | translate }}</ion-label>
          </ion-segment-button>
          @for (c of categories; track c) {
            <ion-segment-button [value]="c">
              <ion-label>{{ 'domain.category.' + c | translate }}</ion-label>
            </ion-segment-button>
          }
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      <section class="filters" [attr.aria-label]="'exercises.list.filtersLabel' | translate">
        <div class="selects">
          <ion-select
            fill="outline"
            labelPlacement="stacked"
            interface="popover"
            [label]="'exercises.list.difficulty' | translate"
            [value]="store.filters().difficulty ?? ALL"
            (ionChange)="onDifficulty($event)"
          >
            <ion-select-option [value]="ALL">{{
              'exercises.list.any' | translate
            }}</ion-select-option>
            @for (d of difficulties; track d) {
              <ion-select-option [value]="d">{{
                'domain.difficulty.' + d | translate
              }}</ion-select-option>
            }
          </ion-select>
          @if (store.sports().length) {
            <ion-select
              fill="outline"
              labelPlacement="stacked"
              interface="popover"
              [label]="'exercises.list.sport' | translate"
              [value]="store.filters().sport ?? ALL"
              (ionChange)="onSport($event)"
            >
              <ion-select-option [value]="ALL">{{
                'exercises.list.anySport' | translate
              }}</ion-select-option>
              @for (s of store.sports(); track s.code) {
                <ion-select-option [value]="s.code">{{ s.name }}</ion-select-option>
              }
            </ion-select>
          }
        </div>
        <ion-toggle
          color="tertiary"
          justify="space-between"
          [checked]="store.filters().onlyMyEquipment"
          (ionChange)="onEquipment($event)"
        >
          {{ 'exercises.list.onlyMyEquipment' | translate }}
        </ion-toggle>
        @if (store.equipmentUnavailable()) {
          <ion-note class="hint" role="status">
            <ion-icon name="information-circle" aria-hidden="true" />
            {{ 'exercises.list.equipmentUnavailable' | translate }}
          </ion-note>
        }
        <div class="summary">
          @if (!store.loading() && !store.error()) {
            <span aria-live="polite">{{
              'exercises.list.results' | translate: { count: store.total() }
            }}</span>
          }
          @if (filterCount()) {
            <ion-button size="small" fill="clear" color="medium" (click)="clearFilters()">
              {{ 'exercises.list.clearFilters' | translate }}
            </ion-button>
          }
        </div>
      </section>

      @if (store.loading()) {
        <corner-loading />
      } @else if (store.error()) {
        <corner-error [error]="store.error()" (retry)="store.reload()" />
      } @else if (!store.items().length) {
        <corner-empty>
          <p>{{ 'exercises.list.empty' | translate }}</p>
          @if (filterCount() || store.filters().q) {
            <ion-button fill="outline" (click)="clearFilters()">
              {{ 'exercises.list.clearFilters' | translate }}
            </ion-button>
          }
        </corner-empty>
      } @else {
        <ion-list lines="full">
          @for (e of store.items(); track e.slug) {
            <ion-item button [detail]="true" [routerLink]="['/tabs/exercises', e.slug]">
              <ion-label class="exercise">
                <h2>{{ e.name }}</h2>
                <div class="meta">
                  <ion-chip color="secondary" [outline]="true">
                    {{ 'domain.category.' + e.category | translate }}
                  </ion-chip>
                  <ion-badge [color]="difficultyColor(e.difficulty)">
                    {{ 'domain.difficulty.' + e.difficulty | translate }}
                  </ion-badge>
                </div>
                @if (e.primaryMuscles.length) {
                  <p class="muscles">
                    <span class="sr-only">{{ 'exercises.list.musclesLabel' | translate }}: </span>
                    @for (m of e.primaryMuscles; track m; let last = $last) {
                      {{ 'domain.muscle.' + m | translate }}{{ last ? '' : ' · ' }}
                    }
                  </p>
                }
                @if (e.equipment.length) {
                  <p class="equipment">
                    <span class="sr-only">{{ 'exercises.list.equipmentLabel' | translate }}: </span>
                    @for (q of e.equipment; track q) {
                      <span class="eq">
                        <ion-icon [name]="equipmentIcon(q)" aria-hidden="true" />
                        {{ 'domain.equipment.' + q | translate }}
                      </span>
                    }
                  </p>
                }
              </ion-label>
            </ion-item>
          }
        </ion-list>

        @if (store.loadMoreFailed()) {
          <div class="more-error" role="alert">
            <p>{{ 'exercises.list.loadMoreError' | translate }}</p>
            <ion-button fill="outline" size="small" (click)="store.loadMore()">
              {{ 'common.actions.retry' | translate }}
            </ion-button>
          </div>
        }

        <ion-infinite-scroll
          [disabled]="!store.hasMore() || store.loadMoreFailed()"
          (ionInfinite)="onInfinite($event)"
        >
          <ion-infinite-scroll-content
            loadingSpinner="crescent"
            [loadingText]="'exercises.list.loadingMore' | translate"
          />
        </ion-infinite-scroll>
      }
    </ion-content>
  `,
  styles: `
    .filters {
      padding: 12px 16px 4px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .selects {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
    }
    ion-toggle {
      padding: 4px 0;
    }
    .hint {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
    }
    .summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 32px;
      color: var(--ion-color-medium);
      font-size: 0.85rem;
    }
    .exercise h2 {
      font-weight: 600;
      margin-bottom: 6px;
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .meta ion-chip {
      margin: 0;
      height: 24px;
      font-size: 0.75rem;
    }
    .muscles {
      margin-top: 6px;
    }
    .equipment {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      margin-top: 4px;
    }
    .eq {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .eq ion-icon {
      color: var(--ion-color-tertiary);
    }
    .more-error {
      text-align: center;
      padding: 16px;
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
export class ExerciseListPage {
  protected readonly store = inject(ExerciseListStore);
  private readonly lang = inject(LanguageService);

  protected readonly ALL = ALL;
  protected readonly categories = ExerciseCategories;
  protected readonly difficulties = Difficulties;
  protected readonly difficultyColor = difficultyColor;
  protected readonly equipmentIcon = equipmentIcon;

  constructor() {
    addIcons({ ...EQUIPMENT_ICON_SET, informationCircle });
    // El contenido llega traducido por la API: recarga al cambiar de idioma.
    effect(() => {
      this.lang.current();
      untracked(() => void this.store.init());
    });
  }

  protected filterCount(): number {
    return activeFilterCount(this.store.filters());
  }

  protected onSearch(ev: ValueEvent): void {
    const q = typeof ev.detail.value === 'string' ? ev.detail.value : '';
    if (q.trim() === this.store.filters().q.trim()) return;
    void this.store.update({ q });
  }

  protected onCategory(ev: ValueEvent): void {
    const category = isCategory(ev.detail.value) ? ev.detail.value : null;
    if (category === this.store.filters().category) return;
    void this.store.update({ category });
  }

  protected onDifficulty(ev: ValueEvent): void {
    const difficulty = isDifficulty(ev.detail.value) ? ev.detail.value : null;
    if (difficulty === this.store.filters().difficulty) return;
    void this.store.update({ difficulty });
  }

  protected onSport(ev: ValueEvent): void {
    const v = ev.detail.value;
    const sport = typeof v === 'string' && v !== ALL ? v : null;
    if (sport === this.store.filters().sport) return;
    void this.store.update({ sport });
  }

  protected async onEquipment(ev: CustomEvent<{ checked: boolean }>): Promise<void> {
    const toggle = ev.target as HTMLIonToggleElement | null;
    const applied = await this.store.setOnlyMyEquipment(ev.detail.checked);
    if (toggle && toggle.checked !== applied) toggle.checked = applied;
  }

  protected clearFilters(): void {
    void this.store.update({
      category: null,
      difficulty: null,
      sport: null,
      onlyMyEquipment: false,
    });
  }

  protected async onRefresh(ev: CustomEvent): Promise<void> {
    await this.store.reload();
    await (ev.target as HTMLIonRefresherElement | null)?.complete();
  }

  protected async onInfinite(ev: CustomEvent): Promise<void> {
    await this.store.loadMore();
    await (ev.target as HTMLIonInfiniteScrollElement | null)?.complete();
  }
}
