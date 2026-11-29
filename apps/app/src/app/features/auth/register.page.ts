import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { IonInputPasswordToggle } from '@ionic/angular/ion-input-password-toggle';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle, ellipseOutline, shieldCheckmark } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import {
  birthDateValidator,
  displayNameValidator,
  emailValidator,
  maxBirthDate,
  passwordPolicyErrors,
  passwordPolicyValidator,
} from './auth-validators';
import { GoogleButton } from './google-button';
import { GoogleAuthFlow } from './google-signup.store';
import { PostAuthNavigator } from './post-auth';

@Component({
  selector: 'corner-register-page',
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
    IonInputPasswordToggle,
    IonCheckbox,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
    GoogleButton,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/auth/login" [text]="'common.actions.back' | translate" />
        </ion-buttons>
        <ion-title>{{ 'auth.register.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        <header class="brand">
          <p>{{ 'auth.register.subtitle' | translate }}</p>
        </header>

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
            autocomplete="new-password"
            fill="outline"
            labelPlacement="floating"
            maxlength="128"
            [label]="'auth.fields.password' | translate"
            [errorText]="'auth.validation.password' | translate"
            aria-describedby="password-hint"
          >
            <ion-input-password-toggle slot="end" />
          </ion-input>
          <div class="hint" id="password-hint">
            {{ 'auth.password.hint' | translate }}
            <ul>
              @for (rule of passwordRules(); track rule.key) {
                <li [class.ok]="rule.ok">
                  <ion-icon
                    [name]="rule.ok ? 'checkmark-circle' : 'ellipse-outline'"
                    aria-hidden="true"
                  />
                  {{ rule.key | translate }}
                </li>
              }
            </ul>
          </div>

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
              {{ 'auth.register.submit' | translate }}
            }
          </ion-button>
        </form>

        <corner-google-button text="signup_with" (credential)="google($event)" />

        <p class="switch">
          {{ 'auth.register.haveAccount' | translate }}
          <a routerLink="/auth/login" [queryParams]="redirectParams()">{{
            'auth.register.toLogin' | translate
          }}</a>
        </p>
      </div>
    </ion-content>
  `,
  styleUrl: './auth.scss',
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly lang = inject(LanguageService);
  private readonly post = inject(PostAuthNavigator);
  private readonly googleFlow = inject(GoogleAuthFlow);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly redirect = input<string | null>(null);
  readonly maxBirth = maxBirthDate();

  readonly form = this.fb.group({
    displayName: ['', [Validators.required, displayNameValidator]],
    email: ['', [Validators.required, emailValidator]],
    password: ['', [Validators.required, passwordPolicyValidator('email')]],
    birthDate: ['', [Validators.required, birthDateValidator()]],
    acceptTerms: [false, Validators.requiredTrue],
  });
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  private readonly birthStatus = toSignal(this.form.controls.birthDate.statusChanges, {
    initialValue: this.form.controls.birthDate.status,
  });

  /** Estado en vivo de cada regla de la contraseña (pista accesible). */
  readonly passwordRules = computed(() => {
    const v = this.value();
    const password = v.password ?? '';
    const errs = passwordPolicyErrors(password, v.email ?? '') ?? {};
    const filled = password.length > 0;
    return [
      { key: 'auth.password.ruleLength', ok: filled && !errs['passwordLength'] },
      { key: 'auth.password.ruleChars', ok: filled && !errs['passwordChars'] },
      { key: 'auth.password.ruleEmail', ok: filled && !errs['passwordEmail'] },
    ];
  });

  readonly birthDateError = computed(() => {
    this.birthStatus();
    const errs = this.form.controls.birthDate.errors ?? {};
    if (errs['underage']) return 'auth.validation.underage';
    if (errs['required']) return 'auth.validation.required';
    return 'auth.validation.birthDate';
  });

  constructor() {
    addIcons({ alertCircle, checkmarkCircle, ellipseOutline, shieldCheckmark });
    // La contraseña depende del email: revalidar al cambiarlo.
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.form.controls.password.updateValueAndValidity({ emitEvent: false }));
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
      const v = this.form.getRawValue();
      const user = await this.auth.register({
        email: v.email.trim(),
        password: v.password,
        displayName: v.displayName.trim().replace(/\s+/g, ' '),
        birthDate: v.birthDate,
        locale: this.lang.current(),
        acceptTerms: v.acceptTerms,
      });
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
