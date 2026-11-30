import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  body,
  book,
  calculator,
  calendar,
  checkmarkCircle,
  diamond,
  leaf,
  lockClosed,
  nutrition,
  restaurant,
  settingsOutline,
  sparkles,
  timer,
} from 'ionicons/icons';
import { map } from 'rxjs';
import { MeStore } from '../../core/account/me.store';
import { BillingApi } from '../../core/api/corner-api';
import { PaywallService } from '../../core/paywall/paywall.service';
import { PREMIUM_FEATURES, resolveReason } from './premium.features';

@Component({
  selector: 'corner-premium-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonFooter,
    IonButton,
    IonIcon,
    IonBadge,
    TranslatePipe,
  ],
  templateUrl: './premium.page.html',
  styleUrl: './premium.page.scss',
})
export class PremiumPage {
  private readonly route = inject(ActivatedRoute);
  private readonly paywall = inject(PaywallService);
  private readonly billing = inject(BillingApi);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);
  protected readonly me = inject(MeStore);
  protected readonly busy = signal(false);

  protected readonly core = PREMIUM_FEATURES.filter((f) => !f.addOn);
  protected readonly addOns = PREMIUM_FEATURES.filter((f) => f.addOn);

  private readonly queryReason = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('reason'))),
    { initialValue: null },
  );
  /** ?reason tiene prioridad (la hoja compartida lo pasa); si no, el último motivo del paywall. */
  protected readonly reason = computed(() =>
    resolveReason(this.queryReason() ?? this.paywall.reason()),
  );

  constructor() {
    addIcons({
      body,
      book,
      calculator,
      calendar,
      checkmarkCircle,
      diamond,
      leaf,
      lockClosed,
      nutrition,
      restaurant,
      settingsOutline,
      sparkles,
      timer,
    });
    void this.me.ensure().catch(() => undefined);
    void this.showCheckoutResult();
  }

  async subscribe(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const { url } = await this.billing.checkout();
      window.location.href = url;
    } catch {
      const t = await this.toasts.create({
        message: this.translate.instant('premium.checkout.error'),
        duration: 3000,
        color: 'danger',
        position: 'bottom',
      });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }

  async manageSubscription(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const { url } = await this.billing.portal();
      window.location.href = url;
    } catch {
      const t = await this.toasts.create({
        message: this.translate.instant('premium.portal.error'),
        duration: 3000,
        color: 'danger',
        position: 'bottom',
      });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }

  private async showCheckoutResult(): Promise<void> {
    const checkout = this.route.snapshot.queryParamMap.get('checkout');
    if (!checkout) return;
    if (checkout === 'success') {
      await this.me.load();
      const t = await this.toasts.create({
        message: this.translate.instant('premium.checkout.success'),
        duration: 4000,
        color: 'success',
        position: 'bottom',
      });
      await t.present();
    }
  }
}
