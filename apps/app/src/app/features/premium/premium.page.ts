import { Component, computed, inject } from '@angular/core';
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
  sparkles,
  timer,
} from 'ionicons/icons';
import { map } from 'rxjs';
import { MeStore } from '../../core/account/me.store';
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
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);
  protected readonly me = inject(MeStore);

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
      sparkles,
      timer,
    });
    void this.me.ensure().catch(() => undefined);
  }

  async subscribe(): Promise<void> {
    const t = await this.toasts.create({
      message: this.translate.instant('premium.soon.toast'),
      duration: 2500,
      color: 'dark',
      position: 'bottom',
    });
    await t.present();
  }
}
