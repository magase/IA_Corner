import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCheckbox } from '@ionic/angular/ion-checkbox';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  alertCircle,
  bodyOutline,
  bulbOutline,
  lockClosedOutline,
  logOutOutline,
  refreshOutline,
  shieldCheckmark,
} from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { OnboardingFlow } from './onboarding.flow';

/** Paso 1: consentimiento explícito para tratar datos de salud (RGPD art. 9). */
@Component({
  selector: 'corner-consent-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonContent,
    IonCheckbox,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ 'onboarding.consent.title' | translate }}</ion-title>
        <ion-buttons slot="end">
          <ion-button
            (click)="logout()"
            [attr.aria-label]="'onboarding.consent.logout' | translate"
          >
            <ion-icon slot="icon-only" name="log-out-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="wrap">
        <header class="intro">
          <ion-icon name="shield-checkmark" color="tertiary" aria-hidden="true" />
          <h1>{{ 'onboarding.consent.heading' | translate }}</h1>
          <p>{{ 'onboarding.consent.intro' | translate }}</p>
        </header>

        <section class="card" aria-labelledby="c-what">
          <ion-icon name="body-outline" aria-hidden="true" />
          <div>
            <h2 id="c-what">{{ 'onboarding.consent.whatTitle' | translate }}</h2>
            <p>{{ 'onboarding.consent.whatText' | translate }}</p>
          </div>
        </section>
        <section class="card" aria-labelledby="c-why">
          <ion-icon name="bulb-outline" aria-hidden="true" />
          <div>
            <h2 id="c-why">{{ 'onboarding.consent.whyTitle' | translate }}</h2>
            <p>{{ 'onboarding.consent.whyText' | translate }}</p>
          </div>
        </section>
        <section class="card" aria-labelledby="c-safe">
          <ion-icon name="lock-closed-outline" aria-hidden="true" />
          <div>
            <h2 id="c-safe">{{ 'onboarding.consent.safeTitle' | translate }}</h2>
            <p>{{ 'onboarding.consent.safeText' | translate }}</p>
          </div>
        </section>
        <section class="card" aria-labelledby="c-withdraw">
          <ion-icon name="refresh-outline" aria-hidden="true" />
          <div>
            <h2 id="c-withdraw">{{ 'onboarding.consent.withdrawTitle' | translate }}</h2>
            <p>{{ 'onboarding.consent.withdrawText' | translate }}</p>
          </div>
        </section>

        <ion-checkbox
          labelPlacement="end"
          justify="start"
          class="check"
          [checked]="checked()"
          (ionChange)="checked.set($event.detail.checked)"
        >
          {{ 'onboarding.consent.checkbox' | translate }}
        </ion-checkbox>

        @if (error(); as err) {
          <p class="form-error" role="alert">
            <ion-icon name="alert-circle" aria-hidden="true" />
            {{ err.i18nKey | translate }}
          </p>
        }

        <ion-button expand="block" class="cta" [disabled]="!checked() || busy()" (click)="accept()">
          @if (busy()) {
            <ion-spinner name="crescent" aria-hidden="true" />
          } @else {
            {{ 'onboarding.consent.accept' | translate }}
          }
        </ion-button>
        <p class="note">{{ 'onboarding.consent.declineNote' | translate }}</p>
      </div>
    </ion-content>
  `,
  styleUrl: './onboarding.scss',
})
export class ConsentPage {
  private readonly flow = inject(OnboardingFlow);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly checked = signal(false);
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);

  constructor() {
    addIcons({
      alertCircle,
      bodyOutline,
      bulbOutline,
      lockClosedOutline,
      logOutOutline,
      refreshOutline,
      shieldCheckmark,
    });
    // Ya dio el consentimiento: directo al perfil.
    if (this.auth.user()?.hasHealthConsent) {
      void this.router.navigateByUrl('/onboarding/profile', { replaceUrl: true });
    }
  }

  async accept(): Promise<void> {
    if (!this.checked() || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.flow.acceptHealthConsent();
      await this.router.navigateByUrl('/onboarding/profile', { replaceUrl: true });
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }

  async logout(): Promise<void> {
    try {
      await this.auth.logout();
    } finally {
      await this.router.navigateByUrl('/auth/login', { replaceUrl: true });
    }
  }
}
