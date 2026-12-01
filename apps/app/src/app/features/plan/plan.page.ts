import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonCardHeader } from '@ionic/angular/ion-card-header';
import { IonCardSubtitle } from '@ionic/angular/ion-card-subtitle';
import { IonCardTitle } from '@ionic/angular/ion-card-title';
import { IonChip } from '@ionic/angular/ion-chip';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonRefresher } from '@ionic/angular/ion-refresher';
import { IonRefresherContent } from '@ionic/angular/ion-refresher-content';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  barbell,
  chevronForward,
  lockClosed,
  personCircle,
  refresh,
  settingsOutline,
  sparkles,
  time,
} from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { PaywallService } from '../../core/paywall/paywall.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { weekCards } from './plan-view';
import { PlanStore } from './plan.store';

/** Semana de entrenamiento: una tarjeta por sesión, hoy destacado. */
@Component({
  selector: 'corner-plan-page',
  imports: [
    RouterLink,
    IonRouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonChip,
    IonLabel,
    IonBadge,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ 'plan.title' | translate }}</ion-title>
        <ion-buttons slot="end">
          <ion-button
            (click)="regenerate()"
            [disabled]="!store.plan() || store.loading()"
            [attr.aria-label]="'plan.actions.regenerate' | translate"
          >
            <ion-icon slot="icon-only" name="refresh" aria-hidden="true" />
          </ion-button>
          <ion-button
            routerLink="/settings"
            [attr.aria-label]="'plan.actions.settings' | translate"
          >
            <ion-icon slot="icon-only" name="settings-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (store.plan(); as plan) {
        <section class="intro ion-padding-horizontal">
          <p class="goal">{{ 'domain.goal.' + plan.goal | translate }}</p>
          <p class="meta">
            {{ 'plan.sessionsPerWeek' | translate: { count: plan.sessions.length } }}
            @if (plan.source === 'AI') {
              · {{ 'plan.sourceAi' | translate }}
            }
          </p>
        </section>

        <ion-button
          class="ai"
          expand="block"
          fill="outline"
          [color]="aiUnlocked() ? 'tertiary' : 'warning'"
          (click)="personalize()"
          [disabled]="store.loading()"
        >
          <ion-icon
            slot="start"
            [name]="aiUnlocked() ? 'sparkles' : 'lock-closed'"
            aria-hidden="true"
          />
          {{ 'plan.actions.ai' | translate }}
          @if (!aiUnlocked()) {
            <ion-badge color="warning" class="premium">{{
              'common.premium' | translate
            }}</ion-badge>
          }
        </ion-button>

        @for (card of cards(); track card.session.id) {
          <ion-card
            button
            [class.today]="card.isToday"
            [routerLink]="['/tabs/plan/session', card.session.id]"
            routerDirection="forward"
          >
            <ion-card-header>
              <ion-card-subtitle>
                {{ 'domain.weekday.' + card.session.dayOfWeek | translate }}
                @if (card.isToday) {
                  <ion-badge color="primary" class="today-badge">{{
                    'plan.today' | translate
                  }}</ion-badge>
                }
              </ion-card-subtitle>
              <ion-card-title>{{
                'domain.focus.' + card.session.focus | translate
              }}</ion-card-title>
            </ion-card-header>
            <ion-card-content>
              <ion-chip color="tertiary" [outline]="true">
                <ion-icon name="barbell" aria-hidden="true" />
                <ion-label>{{
                  'plan.exerciseCount' | translate: { count: card.exerciseCount }
                }}</ion-label>
              </ion-chip>
              <ion-chip color="tertiary" [outline]="true">
                <ion-icon name="time" aria-hidden="true" />
                <ion-label>{{ 'plan.minutes' | translate: { min: card.minutes } }}</ion-label>
              </ion-chip>
              <ion-icon class="chevron" name="chevron-forward" aria-hidden="true" />
            </ion-card-content>
          </ion-card>
        } @empty {
          <corner-empty>{{ 'plan.noSessions' | translate }}</corner-empty>
        }
      } @else if (store.loading()) {
        <corner-loading />
      } @else if (store.issue() === 'onboarding') {
        <div class="cta ion-padding">
          <ion-icon name="person-circle" color="tertiary" aria-hidden="true" />
          <h2>{{ 'plan.onboarding.title' | translate }}</h2>
          <p>{{ 'plan.onboarding.text' | translate }}</p>
          <ion-button expand="block" routerLink="/onboarding">
            {{ 'plan.onboarding.cta' | translate }}
          </ion-button>
        </div>
      } @else if (store.issue() === 'generate') {
        <div class="cta ion-padding">
          <ion-icon name="barbell" color="primary" aria-hidden="true" />
          <h2>{{ 'plan.empty.title' | translate }}</h2>
          <p>{{ 'plan.empty.text' | translate }}</p>
          <ion-button expand="block" (click)="generate()">
            {{ 'plan.actions.generate' | translate }}
          </ion-button>
        </div>
      } @else {
        <corner-error [error]="store.error()" (retry)="load(true)" />
      }
    </ion-content>
  `,
  styles: `
    .intro {
      padding-top: 8px;
    }
    .goal {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
    }
    .meta {
      margin: 4px 0 0;
      color: var(--ion-color-medium);
    }
    .ai {
      margin: 12px 16px 4px;
    }
    .premium {
      margin-left: 8px;
    }
    ion-card {
      position: relative;
      border: 1px solid var(--ion-border-color);
    }
    ion-card.today {
      border: 2px solid var(--ion-color-primary);
    }
    .today-badge {
      margin-left: 8px;
      vertical-align: middle;
    }
    .chevron {
      position: absolute;
      right: 16px;
      bottom: 22px;
      color: var(--ion-color-medium);
    }
    .cta {
      text-align: center;
      margin-top: 32px;
    }
    .cta > ion-icon {
      font-size: 56px;
    }
  `,
})
export class PlanPage implements OnInit {
  protected readonly store = inject(PlanStore);
  private readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);

  private readonly today = signal(new Date());
  readonly cards = computed(() => weekCards(this.store.plan()?.sessions ?? [], this.today()));
  readonly aiUnlocked = computed(() => this.me.features().has('AI_PERSONALIZED_PLAN'));

  constructor() {
    addIcons({
      refresh,
      settingsOutline,
      sparkles,
      lockClosed,
      barbell,
      time,
      chevronForward,
      personCircle,
    });
  }

  ngOnInit(): void {
    void this.me.ensure().catch(() => undefined);
    void this.load();
  }

  ionViewWillEnter(): void {
    this.today.set(new Date());
  }

  async load(force = false): Promise<void> {
    await this.store.load(force).catch(() => undefined);
  }

  async refresh(ev: Event): Promise<void> {
    await Promise.all([this.load(true), this.me.load().catch(() => undefined)]);
    await (ev.target as HTMLIonRefresherElement | null)?.complete();
  }

  async generate(request?: string): Promise<void> {
    try {
      await this.store.generate(request);
      await this.toast('plan.toast.generated');
    } catch (e) {
      const err = ApiError.from(e);
      // 402: el interceptor ya abre el paywall. Si hay plan visible, avisamos sin perderlo.
      if (err.status !== 402 && this.store.plan()) await this.toast(err.i18nKey, 'danger');
    }
  }

  async regenerate(): Promise<void> {
    const t = (k: string) => this.translate.instant(k) as string;
    const alert = await this.alerts.create({
      header: t('plan.regenerate.title'),
      message: t('plan.regenerate.text'),
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        {
          text: t('plan.regenerate.confirm'),
          role: 'confirm',
          handler: () => void this.generate(),
        },
      ],
    });
    await alert.present();
  }

  async personalize(): Promise<void> {
    if (!this.aiUnlocked()) {
      this.paywall.open('AI_PERSONALIZED_PLAN');
      return;
    }
    const t = (k: string) => this.translate.instant(k) as string;
    const alert = await this.alerts.create({
      header: t('plan.ai.title'),
      // RGPD: aviso específico antes de enviar datos de salud a la IA. Pulsar el botón
      // «Aceptar y generar» es el consentimiento explícito (la API lo exige).
      message: `${t('plan.ai.text')}\n\n${t('plan.ai.consent')}`,
      cssClass: 'ai-consent-alert',
      inputs: [
        {
          name: 'request',
          type: 'textarea',
          placeholder: t('plan.ai.placeholder'),
          attributes: { maxlength: 1000, 'aria-label': t('plan.ai.placeholder') },
        },
      ],
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        {
          text: t('plan.ai.acceptAndGenerate'),
          role: 'confirm',
          handler: (v: { request?: string }) => {
            const request = (v.request ?? '').trim();
            if (request.length < 3) return false;
            void this.generate(request);
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  private async toast(key: string, color = 'success'): Promise<void> {
    const toast = await this.toasts.create({
      message: this.translate.instant(key) as string,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
