import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Locale } from '@corner/shared';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonAvatar } from '@ionic/angular/ion-avatar';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonNote } from '@ionic/angular/ion-note';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToggle } from '@ionic/angular/ion-toggle';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  createOutline,
  diamond,
  documentTextOutline,
  downloadOutline,
  informationCircleOutline,
  language,
  logOutOutline,
  personCircle,
  shieldCheckmarkOutline,
  trashOutline,
} from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { APP_VERSION, SettingsService, type ActionResult } from './settings.service';

@Component({
  selector: 'corner-settings-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonIcon,
    IonAvatar,
    IonBadge,
    IonToggle,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    TranslatePipe,
  ],
  providers: [SettingsService],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
})
export class SettingsPage {
  private readonly auth = inject(AuthService);
  protected readonly me = inject(MeStore);
  protected readonly lang = inject(LanguageService);
  protected readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);

  protected readonly version = APP_VERSION;
  protected readonly user = this.auth.user;
  protected readonly initials = computed(() =>
    (this.user()?.displayName ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join(''),
  );

  constructor() {
    addIcons({
      createOutline,
      diamond,
      documentTextOutline,
      downloadOutline,
      informationCircleOutline,
      language,
      logOutOutline,
      personCircle,
      shieldCheckmarkOutline,
      trashOutline,
    });
    void this.me.ensure().catch(() => undefined);
  }

  onLanguage(ev: Event): void {
    const value = (ev as CustomEvent<{ value?: string }>).detail.value;
    if (value === 'es' || value === 'en') this.lang.use(value as Locale);
  }

  async onConsentToggle(ev: Event): Promise<void> {
    const toggle = ev.target as HTMLIonToggleElement;
    const checked = (ev as CustomEvent<{ checked: boolean }>).detail.checked;
    if (checked) {
      // El consentimiento se da (con su explicación) en el onboarding.
      toggle.checked = false;
      await this.router.navigateByUrl('/onboarding');
      return;
    }
    const confirmed = await this.confirm({
      header: 'settings.consent.withdraw.title',
      message: 'settings.consent.withdraw.message',
      confirm: 'settings.consent.withdraw.confirm',
    });
    if (!confirmed) {
      toggle.checked = true;
      return;
    }
    const res = await this.settings.withdrawConsent();
    if (!res.ok) toggle.checked = true;
    await this.report(res, 'settings.consent.withdraw.done');
  }

  async exportData(): Promise<void> {
    await this.report(await this.settings.exportData(), 'settings.data.export.done');
  }

  async deleteAccount(): Promise<void> {
    const t = (k: string) => this.translate.instant(k) as string;
    const alert = await this.alerts.create({
      header: t('settings.data.delete.title'),
      message: t('settings.data.delete.message'),
      inputs: [
        {
          name: 'password',
          type: 'password',
          placeholder: t('settings.data.delete.password'),
          attributes: {
            'aria-label': t('settings.data.delete.password'),
            autocomplete: 'current-password',
            maxlength: 128,
          },
        },
      ],
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        { text: t('settings.data.delete.confirm'), role: 'destructive', cssClass: 'alert-danger' },
      ],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss<{ values?: { password?: string } }>();
    if (role !== 'destructive') return;
    const password = data?.values?.password ?? '';
    if (!password) {
      await this.toast('settings.data.delete.passwordRequired', 'danger');
      return;
    }
    const res = await this.settings.deleteAccount(password);
    await this.report(res, 'settings.data.delete.done');
  }

  async logout(): Promise<void> {
    const confirmed = await this.confirm({
      header: 'settings.logout.title',
      message: 'settings.logout.message',
      confirm: 'settings.logout.confirm',
    });
    if (confirmed) await this.settings.logout();
  }

  async openLegal(): Promise<void> {
    await this.toast('settings.legal.soon');
  }

  private async confirm(k: { header: string; message: string; confirm: string }): Promise<boolean> {
    const t = (key: string) => this.translate.instant(key) as string;
    const alert = await this.alerts.create({
      header: t(k.header),
      message: t(k.message),
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        { text: t(k.confirm), role: 'confirm', cssClass: 'alert-danger' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  private async report(res: ActionResult, okKey: string): Promise<void> {
    if (res.ok) await this.toast(okKey);
    else if (res.error.code !== 'BUSY') await this.toast(res.error.i18nKey, 'danger');
  }

  private async toast(key: string, color = 'dark'): Promise<void> {
    const t = await this.toasts.create({
      message: this.translate.instant(key),
      duration: 2500,
      color,
      position: 'bottom',
    });
    await t.present();
  }
}
