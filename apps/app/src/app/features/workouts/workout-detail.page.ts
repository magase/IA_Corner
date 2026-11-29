import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { WorkoutLogDto } from '@corner/shared';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { trashOutline } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { WorkoutsApi } from '../../core/api/corner-api';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { formatDateTime, groupEntries, setParts } from './workouts-view';
import { WorkoutsStore } from './workouts.store';

/** Detalle de un entrenamiento registrado. */
@Component({
  selector: 'corner-workout-detail-page',
  imports: [
    RouterLink,
    IonRouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonCard,
    IonCardContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button
            defaultHref="/tabs/workouts"
            [text]="'common.actions.back' | translate"
          />
        </ion-buttons>
        <ion-title>{{ 'workouts.detail.title' | translate }}</ion-title>
        @if (workout()) {
          <ion-buttons slot="end">
            <ion-button
              color="danger"
              (click)="confirmDelete()"
              [attr.aria-label]="'common.actions.delete' | translate"
            >
              <ion-icon slot="icon-only" name="trash-outline" aria-hidden="true" />
            </ion-button>
          </ion-buttons>
        }
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (workout(); as w) {
        <section class="ion-padding">
          <h1>{{ date(w.performedAt) }}</h1>
          @if (w.sessionId) {
            <ion-button
              fill="clear"
              size="small"
              color="tertiary"
              class="plan-link"
              [routerLink]="['/tabs/plan/session', w.sessionId]"
            >
              {{ 'workouts.detail.viewSession' | translate }}
            </ion-button>
          }
        </section>

        <ion-card>
          <ion-card-content>
            <dl class="stats">
              <div>
                <dt>{{ 'workouts.fields.durationMin' | translate }}</dt>
                <dd>
                  {{
                    w.durationMin !== null
                      ? ('workouts.durationValue' | translate: { min: w.durationMin })
                      : '—'
                  }}
                </dd>
              </div>
              <div>
                <dt>{{ 'workouts.fields.rpe' | translate }}</dt>
                <dd>{{ w.rpe ?? '—' }}</dd>
              </div>
              <div>
                <dt>{{ 'workouts.fields.feeling' | translate }}</dt>
                <dd>
                  {{ w.feeling !== null ? ('workouts.feeling.' + w.feeling | translate) : '—' }}
                </dd>
              </div>
            </dl>
            @if (w.notes) {
              <p class="notes">{{ w.notes }}</p>
            }
          </ion-card-content>
        </ion-card>

        @for (g of groups(); track g.slug) {
          <ion-list>
            <ion-list-header>
              <ion-label>
                <a [routerLink]="['/tabs/exercises', g.slug]">{{ g.name }}</a>
              </ion-label>
            </ion-list-header>
            @for (s of g.sets; track s.setIndex) {
              <ion-item lines="inset">
                <ion-note slot="start" class="idx">{{
                  'workouts.set.label' | translate: { n: s.setIndex }
                }}</ion-note>
                <ion-label>
                  @for (p of parts(s); track p.key; let last = $last) {
                    {{ p.key | translate: p.params }}
                    @if (!last) {
                      ·
                    }
                  }
                </ion-label>
              </ion-item>
            }
          </ion-list>
        } @empty {
          <corner-empty>{{ 'workouts.detail.noEntries' | translate }}</corner-empty>
        }
      } @else if (loading()) {
        <corner-loading />
      } @else if (error()) {
        <corner-error [error]="error()" (retry)="load()" />
      }
    </ion-content>
  `,
  styles: `
    h1 {
      margin: 0;
      font-size: 1.3rem;
      font-weight: 700;
      text-transform: capitalize;
    }
    .plan-link {
      margin: 4px 0 0 -8px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin: 0;
      text-align: center;
    }
    dt {
      font-size: 0.75rem;
      color: var(--ion-color-medium);
    }
    dd {
      margin: 4px 0 0;
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--ion-text-color);
    }
    .notes {
      margin-top: 12px;
      white-space: pre-wrap;
    }
    ion-list-header a {
      color: var(--ion-color-tertiary);
      text-decoration: none;
      font-weight: 600;
    }
    .idx {
      min-width: 64px;
    }
  `,
})
export class WorkoutDetailPage implements OnInit {
  /** Parámetro de ruta :id. */
  readonly id = input.required<string>();

  private readonly api = inject(WorkoutsApi);
  private readonly store = inject(WorkoutsStore);
  private readonly lang = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);

  readonly workout = signal<WorkoutLogDto | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly groups = computed(() => groupEntries(this.workout()?.entries ?? []));
  protected readonly parts = setParts;

  constructor() {
    addIcons({ trashOutline });
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.workout.set(await this.api.get(this.id()));
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.loading.set(false);
    }
  }

  date(iso: string): string {
    return formatDateTime(iso, this.lang.current());
  }

  async confirmDelete(): Promise<void> {
    const t = (k: string) => this.translate.instant(k) as string;
    const alert = await this.alerts.create({
      header: t('workouts.delete.title'),
      message: t('workouts.delete.text'),
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        { text: t('common.actions.delete'), role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') return;
    try {
      await this.store.remove(this.id());
      await this.toast('workouts.delete.done', 'success');
      await this.router.navigateByUrl('/tabs/workouts', { replaceUrl: true });
    } catch (e) {
      await this.toast(ApiError.from(e).i18nKey, 'danger');
    }
  }

  private async toast(key: string, color: string): Promise<void> {
    const toast = await this.toasts.create({
      message: this.translate.instant(key) as string,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
