import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import type { ExerciseDetailDto, SportDto } from '@corner/shared';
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
import { IonLabel } from '@ionic/angular/ion-label';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, bulb, film } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi } from '../../core/api/corner-api';
import { LanguageService } from '../../core/i18n/language.service';
import { ErrorView, LoadingView } from '../../shared/components/state-views';
import { defaultItems, difficultyColor, equipmentIcon, EQUIPMENT_ICON_SET } from './exercise-view';

/** Ficha de un ejercicio (/tabs/exercises/:slug). */
@Component({
  selector: 'corner-exercise-detail',
  imports: [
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
    IonLabel,
    TranslatePipe,
    LoadingView,
    ErrorView,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button
            defaultHref="/tabs/exercises"
            [text]="'common.actions.back' | translate"
          />
        </ion-buttons>
        <ion-title>{{ exercise()?.name ?? ('exercises.detail.title' | translate) }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      @if (loading()) {
        <corner-loading />
      } @else if (error()) {
        <corner-error [error]="error()" (retry)="load()" />
      } @else if (exercise(); as e) {
        <article>
          <header class="hero">
            <h1>{{ e.name }}</h1>
            <div class="meta">
              <ion-chip color="secondary" [outline]="true">
                {{ 'domain.category.' + e.category | translate }}
              </ion-chip>
              <ion-badge [color]="difficultyColor(e.difficulty)">
                {{ 'domain.difficulty.' + e.difficulty | translate }}
              </ion-badge>
              <span class="measure">{{ 'domain.measure.' + e.measureType | translate }}</span>
            </div>
          </header>

          @if (e.media; as m) {
            @if (m.type === 'video') {
              <video
                class="media"
                [src]="m.url"
                controls
                playsinline
                preload="metadata"
                [attr.aria-label]="e.name"
              ></video>
            } @else {
              <img class="media" [src]="m.url" [alt]="e.name" loading="lazy" />
            }
          } @else {
            <div
              class="media placeholder"
              role="img"
              [attr.aria-label]="'exercises.detail.mediaSoon' | translate"
            >
              <ion-icon name="film" aria-hidden="true" />
              <strong>{{ 'exercises.detail.mediaSoon' | translate }}</strong>
              <span>{{ 'exercises.detail.mediaSoonHint' | translate }}</span>
            </div>
          }

          @if (e.description) {
            <p class="description">{{ e.description }}</p>
          }

          @if (defaults().length) {
            <ion-card>
              <ion-card-header>
                <ion-card-title>{{ 'exercises.detail.defaults.title' | translate }}</ion-card-title>
              </ion-card-header>
              <ion-card-content>
                <dl class="defaults">
                  @for (d of defaults(); track d.key) {
                    <div>
                      <dt>{{ d.key + 'Label' | translate }}</dt>
                      <dd>{{ d.key | translate: d.params }}</dd>
                    </div>
                  }
                </dl>
              </ion-card-content>
            </ion-card>
          }

          @if (e.steps.length) {
            <section>
              <h2>{{ 'exercises.detail.steps' | translate }}</h2>
              <ol class="steps">
                @for (s of e.steps; track $index) {
                  <li>{{ s }}</li>
                }
              </ol>
            </section>
          }

          @if (e.commonMistakes.length) {
            <section>
              <h2>{{ 'exercises.detail.mistakes' | translate }}</h2>
              <ul class="bullets">
                @for (s of e.commonMistakes; track $index) {
                  <li>
                    <ion-icon name="alert-circle" color="primary" aria-hidden="true" />{{ s }}
                  </li>
                }
              </ul>
            </section>
          }

          @if (e.tips.length) {
            <section>
              <h2>{{ 'exercises.detail.tips' | translate }}</h2>
              <ul class="bullets">
                @for (s of e.tips; track $index) {
                  <li><ion-icon name="bulb" color="tertiary" aria-hidden="true" />{{ s }}</li>
                }
              </ul>
            </section>
          }

          <section>
            <h2>{{ 'exercises.detail.muscles' | translate }}</h2>
            @if (e.primaryMuscles.length) {
              <h3>{{ 'exercises.detail.primary' | translate }}</h3>
              <div class="chips">
                @for (m of e.primaryMuscles; track m) {
                  <ion-chip color="primary">
                    <ion-label>{{ 'domain.muscle.' + m | translate }}</ion-label>
                  </ion-chip>
                }
              </div>
            }
            @if (e.secondaryMuscles.length) {
              <h3>{{ 'exercises.detail.secondary' | translate }}</h3>
              <div class="chips">
                @for (m of e.secondaryMuscles; track m) {
                  <ion-chip [outline]="true">
                    <ion-label>{{ 'domain.muscle.' + m | translate }}</ion-label>
                  </ion-chip>
                }
              </div>
            }
          </section>

          @if (e.equipment.length) {
            <section>
              <h2>{{ 'exercises.detail.equipment' | translate }}</h2>
              <div class="chips">
                @for (q of e.equipment; track q) {
                  <ion-chip color="tertiary" [outline]="true">
                    <ion-icon [name]="equipmentIcon(q)" aria-hidden="true" />
                    <ion-label>{{ 'domain.equipment.' + q | translate }}</ion-label>
                  </ion-chip>
                }
              </div>
            </section>
          }

          @if (sportNames().length) {
            <section>
              <h2>{{ 'exercises.detail.sports' | translate }}</h2>
              <div class="chips">
                @for (s of sportNames(); track s) {
                  <ion-chip color="secondary">
                    <ion-label>{{ s }}</ion-label>
                  </ion-chip>
                }
              </div>
            </section>
          }
        </article>
      }
    </ion-content>
  `,
  styles: `
    .hero h1 {
      font-size: 1.6rem;
      font-weight: 700;
      margin: 4px 0 8px;
    }
    .meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .meta ion-chip {
      margin: 0;
    }
    .measure {
      color: var(--ion-color-medium);
      font-size: 0.85rem;
    }
    .media {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 12px;
      margin: 16px 0;
      object-fit: cover;
      background: var(--ion-card-background);
    }
    .placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 1px dashed var(--ion-border-color);
      background: linear-gradient(
        135deg,
        rgba(var(--ion-color-secondary-rgb), 0.25),
        rgba(var(--ion-color-primary-rgb), 0.12)
      );
      text-align: center;
      padding: 16px;
    }
    .placeholder ion-icon {
      font-size: 40px;
      color: var(--ion-color-tertiary);
    }
    .placeholder span {
      color: var(--ion-color-medium);
      font-size: 0.85rem;
    }
    .description {
      line-height: 1.55;
    }
    ion-card {
      margin: 16px 0;
    }
    .defaults {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 12px;
      margin: 0;
    }
    .defaults dt {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ion-color-medium);
    }
    .defaults dd {
      margin: 2px 0 0;
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--ion-text-color);
    }
    section {
      margin-top: 20px;
    }
    h2 {
      font-size: 1.1rem;
      font-weight: 600;
      margin: 0 0 8px;
    }
    h3 {
      font-size: 0.85rem;
      color: var(--ion-color-medium);
      margin: 8px 0 4px;
    }
    .steps {
      padding-left: 22px;
      margin: 0;
    }
    .steps li {
      margin-bottom: 8px;
      line-height: 1.5;
    }
    .steps li::marker {
      color: var(--ion-color-primary);
      font-weight: 700;
    }
    .bullets {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .bullets li {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      margin-bottom: 8px;
      line-height: 1.5;
    }
    .bullets ion-icon {
      flex: none;
      margin-top: 3px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
    }
  `,
})
export class ExerciseDetailPage {
  private readonly catalog = inject(CatalogApi);
  private readonly lang = inject(LanguageService);

  /** Parámetro de ruta (withComponentInputBinding). */
  readonly slug = input.required<string>();

  protected readonly exercise = signal<ExerciseDetailDto | null>(null);
  protected readonly sports = signal<SportDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly defaults = computed(() => {
    const e = this.exercise();
    return e ? defaultItems(e.defaults) : [];
  });

  /** Nombres traducidos de los deportes (si no hay catálogo, el código). */
  protected readonly sportNames = computed(() => {
    const e = this.exercise();
    if (!e) return [];
    const byCode = new Map(this.sports().map((s) => [s.code, s]));
    return e.sports
      .filter((code) => byCode.get(code)?.category !== 'GRAPPLING')
      .map((code) => byCode.get(code)?.name ?? code);
  });

  protected readonly difficultyColor = difficultyColor;
  protected readonly equipmentIcon = equipmentIcon;

  private seq = 0;

  constructor() {
    addIcons({ ...EQUIPMENT_ICON_SET, film, alertCircle, bulb });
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
    void this.catalog
      .sports()
      .then((s) => this.sports.set(s))
      .catch(() => this.sports.set([]));
    try {
      const e = await this.catalog.exercise(this.slug());
      if (seq === this.seq) this.exercise.set(e);
    } catch (err) {
      if (seq === this.seq) {
        this.exercise.set(null);
        this.error.set(ApiError.from(err));
      }
    } finally {
      if (seq === this.seq) this.loading.set(false);
    }
  }
}
