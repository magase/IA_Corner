import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCheckbox } from '@ionic/angular/ion-checkbox';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, logoGoogle, shieldCheckmark } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { birthDateValidator, displayNameValidator, maxBirthDate } from './auth-validators';
import { GoogleAuthFlow, GoogleSignupStore } from './google-signup.store';

/** Completa el alta con Google: la API pidió fecha de nacimiento, nombre y términos. */
@Component({
  selector: 'corner-google-complete-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonInput,
    IonCheckbox,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/auth/login" [text]="'common.actions.back' | translate" />
        </ion-buttons>
        <ion-title>{{ 'auth.googleComplete.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        <header class="brand">
          <p>
            <ion-icon name="logo-google" aria-hidden="true" />
            {{ 'auth.googleComplete.subtitle' | translate }}
          </p>
          @if (email()) {
            <p>
              <strong>{{ email() }}</strong>
            </p>
          }
        </header>

        @if (hasToken()) {
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <ion-input
              formControlName="displayName"
              autocomplete="nickname"
              fill="outline"
              labelPlacement="floating"
              maxlength="80"
              [label]="'auth.fields.displayName' | translate"
              [errorText]="'auth.validation.displayName' | translate"
            />
            <ion-input
              formControlName="birthDate"
              type="date"
              fill="outline"
              labelPlacement="stacked"
              [max]="maxBirth"
              min="1900-01-01"
              [label]="'auth.fields.birthDate' | translate"
              [errorText]="birthDateError() | translate"
            />
            <div class="notice" role="note">
              <ion-icon name="shield-checkmark" aria-hidden="true" />
              <span>{{ 'auth.register.adultNotice' | translate }}</span>
            </div>
            <ion-checkbox formControlName="acceptTerms" labelPlacement="end" class="terms">
              {{ 'auth.register.acceptTerms' | translate }}
            </ion-checkbox>
            @if (form.controls.acceptTerms.touched && form.controls.acceptTerms.invalid) {
              <p class="field-error" role="alert">{{ 'auth.validation.terms' | translate }}</p>
            }

            @if (error(); as err) {
              <p class="form-error" role="alert">
                <ion-icon name="alert-circle" aria-hidden="true" />
                {{ err.i18nKey | translate }}
              </p>
            }

            <ion-button type="submit" expand="block" [disabled]="busy()">
              @if (busy()) {
                <ion-spinner name="crescent" aria-hidden="true" />
              } @else {
                {{ 'auth.googleComplete.submit' | translate }}
              }
            </ion-button>
          </form>
        } @else {
          <p class="form-error" role="alert">
            <ion-icon name="alert-circle" aria-hidden="true" />
            {{ 'auth.googleComplete.expired' | translate }}
          </p>
        }

        <p class="switch">
          <a routerLink="/auth/login">{{ 'auth.googleComplete.backToLogin' | translate }}</a>
        </p>
      </div>
    </ion-content>
  `,
  styleUrl: './auth.scss',
})
export class GoogleCompletePage {
  private readonly store = inject(GoogleSignupStore);
  private readonly flow = inject(GoogleAuthFlow);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly maxBirth = maxBirthDate();
  readonly hasToken = computed(() => this.store.pending() !== null);
  readonly email = computed(() => this.store.pending()?.email ?? null);

  readonly form = this.fb.group({
    displayName: [
      this.store.pending()?.suggestedName ?? '',
      [Validators.required, displayNameValidator],
    ],
    birthDate: ['', [Validators.required, birthDateValidator()]],
    acceptTerms: [false, Validators.requiredTrue],
  });
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);

  private readonly birthStatus = toSignal(this.form.controls.birthDate.statusChanges, {
    initialValue: this.form.controls.birthDate.status,
  });
  readonly birthDateError = computed(() => {
    this.birthStatus();
    const errs = this.form.controls.birthDate.errors ?? {};
    if (errs['underage']) return 'auth.validation.underage';
    if (errs['required']) return 'auth.validation.required';
    return 'auth.validation.birthDate';
  });

  constructor() {
    addIcons({ alertCircle, logoGoogle, shieldCheckmark });
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const { displayName, birthDate } = this.form.getRawValue();
      const err = await this.flow.complete({ displayName, birthDate });
      this.error.set(err);
      // Token caducado o inválido: hay que volver a pulsar el botón de Google.
      if (err?.reason === 'INVALID_GOOGLE_TOKEN') {
        this.store.clear();
      }
    } finally {
      this.busy.set(false);
    }
  }
}
