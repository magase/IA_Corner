import { Component, type OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, checkmarkCircle, mailOutline } from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { AccountApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'corner-verify-email-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ 'auth.verifyEmail.title' | translate }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="auth">
        @if (verified()) {
          <div class="success-box">
            <ion-icon name="checkmark-circle" class="success-icon" />
            <h2>{{ 'auth.verifyEmail.success' | translate }}</h2>
            <ion-button expand="block" routerLink="/onboarding">
              {{ 'auth.verifyEmail.continue' | translate }}
            </ion-button>
          </div>
        } @else {
          <div class="verify-box">
            <ion-icon name="mail-outline" class="mail-icon" />
            <h2>{{ 'auth.verifyEmail.title' | translate }}</h2>
            <p [innerHTML]="subtitleWithEmail()"></p>
            <p class="hint">{{ 'auth.verifyEmail.checkSpam' | translate }}</p>

            @if (error(); as err) {
              <p class="form-error" role="alert">
                <ion-icon name="alert-circle" aria-hidden="true" />
                {{ err.i18nKey | translate }}
              </p>
            }

            @if (resent()) {
              <p class="success-msg">{{ 'auth.verifyEmail.resent' | translate }}</p>
            }

            <ion-button expand="block" fill="outline" [disabled]="busy()" (click)="resend()">
              @if (busy()) {
                <ion-spinner name="crescent" aria-hidden="true" />
              } @else {
                {{ 'auth.verifyEmail.resend' | translate }}
              }
            </ion-button>
          </div>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .verify-box,
    .success-box {
      text-align: center;
      padding-top: 24px;
    }
    .mail-icon,
    .success-icon {
      font-size: 64px;
      color: var(--ion-color-primary);
      margin-bottom: 12px;
    }
    .success-icon {
      color: var(--ion-color-success);
    }
    .success-msg {
      color: var(--ion-color-success);
      font-size: 0.9rem;
    }
    h2 {
      margin: 0 0 12px;
    }
    p {
      color: var(--ion-color-medium);
    }
  `,
  styleUrl: './auth.scss',
})
export class VerifyEmailPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly accountApi = inject(AccountApi);
  private readonly router = inject(Router);

  readonly token = input<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly resent = signal(false);
  readonly verified = signal(false);

  constructor() {
    addIcons({ alertCircle, checkmarkCircle, mailOutline });
  }

  async ngOnInit(): Promise<void> {
    const t = this.token();
    if (t) {
      this.busy.set(true);
      try {
        await this.auth.verifyEmail(t);
        this.verified.set(true);
      } catch (e) {
        this.error.set(ApiError.from(e));
      } finally {
        this.busy.set(false);
      }
    }
  }

  subtitleWithEmail(): string {
    const email = this.auth.user()?.email ?? '';
    return `Te hemos enviado un email a <strong>${email}</strong>. Pulsa el enlace para verificar tu cuenta.`;
  }

  async resend(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.resent.set(false);
    try {
      await this.accountApi.resendVerification();
      this.resent.set(true);
    } catch (e) {
      this.error.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }
}
