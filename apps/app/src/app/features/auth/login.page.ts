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
import { alertCircle } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { emailValidator } from './auth-validators';
import { GoogleButton } from './google-button';
import { GoogleAuthFlow } from './google-signup.store';
import { PostAuthNavigator } from './post-auth';

@Component({
  selector: 'corner-login-page',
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
    GoogleButton,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ 'auth.login.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        <header class="brand">
          <h1>{{ 'common.appName' | translate }}</h1>
          <p>{{ 'auth.login.subtitle' | translate }}</p>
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
          <ion-input
            formControlName="password"
            type="password"
            autocomplete="current-password"
            fill="outline"
            labelPlacement="floating"
            [label]="'auth.fields.password' | translate"
            [errorText]="'auth.validation.required' | translate"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>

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
              {{ 'auth.login.submit' | translate }}
            }
          </ion-button>

          <p class="forgot-link">
            <a routerLink="/auth/forgot-password">{{ 'auth.forgotPassword.title' | translate }}</a>
          </p>
        </form>

        <corner-google-button text="signin_with" (credential)="google($event)" />

        <p class="switch">
          {{ 'auth.login.noAccount' | translate }}
          <a routerLink="/auth/register" [queryParams]="redirectParams()">{{
            'auth.login.toRegister' | translate
          }}</a>
        </p>
      </div>
    </ion-content>
  `,
  styleUrl: './auth.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly post = inject(PostAuthNavigator);
  private readonly googleFlow = inject(GoogleAuthFlow);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Query param `?redirect=` (enlazado por withComponentInputBinding). */
  readonly redirect = input<string | null>(null);

  readonly form = this.fb.group({
    email: ['', [Validators.required, emailValidator]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);

  constructor() {
    addIcons({ alertCircle });
  }

  redirectParams(): Record<string, string> | null {
    const r = this.redirect();
    return r ? { redirect: r } : null;
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const { email, password } = this.form.getRawValue();
      const user = await this.auth.login(email.trim(), password);
      await this.post.go(user, this.redirect());
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }

  async google(idToken: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.error.set(await this.googleFlow.signIn(idToken, this.redirect()));
    } finally {
      this.busy.set(false);
    }
  }
}
