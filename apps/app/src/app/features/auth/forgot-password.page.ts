import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { emailValidator } from './auth-validators';

@Component({
  selector: 'corner-forgot-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ 'auth.forgotPassword.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        @if (sent()) {
          <div class="verify-box">
            <h2>{{ 'auth.forgotPassword.title' | translate }}</h2>
            <p>{{ 'auth.forgotPassword.sent' | translate }}</p>
            <ion-button expand="block" fill="outline" routerLink="/auth/login">
              {{ 'auth.forgotPassword.backToLogin' | translate }}
            </ion-button>
          </div>
        } @else {
          <header class="brand">
            <h1>{{ 'auth.forgotPassword.title' | translate }}</h1>
            <p>{{ 'auth.forgotPassword.subtitle' | translate }}</p>
          </header>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <ion-input
              formControlName="email"
              type="email"
              inputmode="email"
              autocomplete="email"
              fill="outline"
              labelPlacement="floating"
              [label]="'auth.fields.email' | translate"
              [errorText]="'auth.validation.email' | translate"
            />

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
                {{ 'auth.forgotPassword.submit' | translate }}
              }
            </ion-button>
          </form>

          <p class="switch">
            <a routerLink="/auth/login">{{ 'auth.forgotPassword.backToLogin' | translate }}</a>
          </p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .verify-box {
      text-align: center;
      padding-top: 24px;
    }
    .verify-box h2 {
      margin: 0 0 12px;
    }
    .verify-box p {
      color: var(--ion-color-medium);
      margin-bottom: 24px;
    }
  `,
  styleUrl: './auth.scss',
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly form = this.fb.group({
    email: ['', [Validators.required, emailValidator]],
  });
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly sent = signal(false);

  constructor() {
    addIcons({ alertCircle });
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.forgotPassword(this.form.getRawValue().email.trim());
      this.sent.set(true);
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }
}
