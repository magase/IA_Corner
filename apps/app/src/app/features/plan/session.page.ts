import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { create, lockClosed, stopwatch, time } from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { PaywallService } from '../../core/paywall/paywall.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { estimateSessionMinutes, groupByBlock, prescription, suggestedTimer } from './plan-view';
import { PlanStore } from './plan.store';
import { RoundTimer } from './round-timer/round-timer';

/** Detalle de una sesión del plan: ejercicios por bloque, registrar y temporizador de rounds. */
@Component({
  selector: 'corner-session-page',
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
    IonFooter,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonBadge,
    IonModal,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
    RoundTimer,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/plan" [text]="'common.actions.back' | translate" />
        </ion-buttons>
        <ion-title>
          @if (session(); as s) {
            {{ 'domain.weekday.' + s.dayOfWeek | translate }}
          } @else {
            {{ 'plan.session.title' | translate }}
          }
        </ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (session(); as s) {
        <section class="intro ion-padding">
          <h1>{{ 'domain.focus.' + s.focus | translate }}</h1>
          <p class="meta">
            <ion-icon name="time" aria-hidden="true" />
            {{ 'plan.minutes' | translate: { min: minutes() } }} ·
            {{ 'plan.exerciseCount' | translate: { count: s.exercises.length } }}
          </p>
          <ion-button
            fill="outline"
            [color]="timerUnlocked() ? 'tertiary' : 'warning'"
            (click)="openTimer()"
          >
            <ion-icon
              slot="start"
              [name]="timerUnlocked() ? 'stopwatch' : 'lock-closed'"
              aria-hidden="true"
            />
            {{ 'plan.timer.open' | translate }}
            @if (!timerUnlocked()) {
              <ion-badge color="warning" class="premium">{{
                'common.premium' | translate
              }}</ion-badge>
            }
          </ion-button>
        </section>

        @for (group of groups(); track group.block) {
          <ion-list>
            <ion-list-header>
              <ion-label>{{ 'domain.block.' + group.block | translate }}</ion-label>
            </ion-list-header>
            @for (ex of group.exercises; track $index) {
              <ion-item
                button
                detail
                [routerLink]="['/tabs/exercises', ex.slug]"
                routerDirection="forward"
              >
                <ion-label>
                  <h3>{{ ex.name }}</h3>
                  <p>
                    @for (part of rx(ex); track part.key; let last = $last) {
                      {{ part.key | translate: part.params }}
                      @if (!last) {
                        ·
                      }
                    }
                  </p>
                </ion-label>
                <ion-note slot="end">{{ 'domain.category.' + ex.category | translate }}</ion-note>
              </ion-item>
            }
          </ion-list>
        }
      } @else if (store.loading()) {
        <corner-loading />
      } @else if (store.error() && !store.plan()) {
        <corner-error [error]="store.error()" (retry)="load(true)" />
      } @else {
        <corner-empty>{{ 'plan.session.notFound' | translate }}</corner-empty>
      }

      <ion-modal [isOpen]="timerOpen()" (didDismiss)="timerOpen.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>{{ 'plan.timer.title' | translate }}</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="timerOpen.set(false)">
                  {{ 'common.actions.close' | translate }}
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content>
            <corner-round-timer [initial]="timerConfig()" />
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>

    @if (session()) {
      <ion-footer>
        <ion-toolbar>
          <ion-button expand="block" class="ion-margin-horizontal" (click)="logSession()">
            <ion-icon slot="start" name="create" aria-hidden="true" />
            {{ 'plan.session.log' | translate }}
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    }
  `,
  styles: `
    h1 {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 700;
    }
    .meta {
      margin: 6px 0 12px;
      color: var(--ion-color-medium);
    }
    .meta ion-icon {
      vertical-align: middle;
    }
    .premium {
      margin-left: 8px;
    }
    ion-list-header {
      color: var(--ion-color-tertiary);
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-size: 0.8rem;
    }
  `,
})
export class SessionPage implements OnInit {
  /** Parámetro de ruta :id. */
  readonly id = input.required<string>();

  protected readonly store = inject(PlanStore);
  private readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly router = inject(Router);

  readonly timerOpen = signal(false);
  readonly session = computed(
    () => this.store.plan()?.sessions.find((s) => s.id === this.id()) ?? null,
  );
  readonly groups = computed(() => groupByBlock(this.session()?.exercises ?? []));
  readonly minutes = computed(() => {
    const s = this.session();
    return s ? estimateSessionMinutes(s) : 0;
  });
  readonly timerUnlocked = computed(() => this.me.features().has('ROUND_TIMER'));
  readonly timerConfig = computed(() => suggestedTimer(this.session()));
  protected readonly rx = prescription;

  constructor() {
    addIcons({ time, stopwatch, lockClosed, create });
  }

  ngOnInit(): void {
    void this.me.ensure().catch(() => undefined);
    void this.load();
  }

  async load(force = false): Promise<void> {
    await this.store.load(force).catch(() => undefined);
  }

  openTimer(): void {
    if (!this.timerUnlocked()) {
      this.paywall.open('ROUND_TIMER');
      return;
    }
    this.timerOpen.set(true);
  }

  logSession(): void {
    void this.router.navigate(['/tabs/workouts/new'], { queryParams: { sessionId: this.id() } });
  }
}
