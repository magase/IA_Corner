import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonInputPasswordToggle } from '@ionic/angular/ion-input-password-toggle';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { PASSWORD_MIN_LENGTH, passwordPolicyErrors } from './auth-validators';

@Component({
  selector: 'corner-reset-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ 'auth.resetPassword.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        @if (success()) {
          <div class="success-box">
            <ion-icon name="checkmark-circle" class="success-icon" />
            <h2>{{ 'auth.resetPassword.success' | translate }}</h2>
            <ion-button expand="block" routerLink="/auth/login">
              {{ 'auth.resetPassword.backToLogin' | translate }}
            </ion-button>
          </div>
        } @else {
          <header class="brand">
            <h1>{{ 'auth.resetPassword.title' | translate }}</h1>
            <p>{{ 'auth.resetPassword.subtitle' | translate }}</p>
          </header>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <ion-input
              formControlName="password"
              type="password"
              autocomplete="new-password"
              fill="outline"
              labelPlacement="floating"
              [label]="'auth.resetPassword.newPassword' | translate"
              [errorText]="'auth.validation.password' | translate"
            >
              <ion-input-password-toggle slot="end" />
            </ion-input>

            <div class="hint">
              <p>{{ 'auth.password.hint' | translate }}</p>
              <ul>
                <li [class.ok]="policyOk('length')">
                  {{ 'auth.password.ruleLength' | translate }}
                </li>
                <li [class.ok]="policyOk('chars')">{{ 'auth.password.ruleChars' | translate }}</li>
              </ul>
            </div>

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
                {{ 'auth.resetPassword.submit' | translate }}
              }
            </ion-button>
          </form>

          <p class="switch">
            <a routerLink="/auth/login">{{ 'auth.resetPassword.backToLogin' | translate }}</a>
          </p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .success-box {
      text-align: center;
      padding-top: 24px;
    }
    .success-icon {
      font-size: 64px;
      color: var(--ion-color-success);
      margin-bottom: 12px;
    }
    .success-box h2 {
      margin: 0 0 24px;
    }
  `,
  styleUrl: './auth.scss',
})
export class ResetPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly token = input<string | null>(null);
  readonly form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)]],
  });
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly success = signal(false);

  constructor() {
    addIcons({ alertCircle, checkmarkCircle });
  }

  policyOk(rule: 'length' | 'chars'): boolean {
    const pwd = this.form.controls.password.value;
    if (!pwd) return false;
    const errors = passwordPolicyErrors(pwd, '');
    if (rule === 'length') return !errors?.['passwordLength'];
    return !errors?.['passwordChars'];
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    const t = this.token();
    if (!t) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.resetPassword(t, this.form.getRawValue().password);
      this.success.set(true);
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }
}
