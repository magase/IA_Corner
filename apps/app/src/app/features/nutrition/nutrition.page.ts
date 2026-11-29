import { Component, inject, type OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Feature } from '@corner/shared';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonCardHeader } from '@ionic/angular/ion-card-header';
import { IonCardSubtitle } from '@ionic/angular/ion-card-subtitle';
import { IonCardTitle } from '@ionic/angular/ion-card-title';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRefresher } from '@ionic/angular/ion-refresher';
import { IonRefresherContent } from '@ionic/angular/ion-refresher-content';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  calculator,
  checkmarkCircle,
  chevronForward,
  flask,
  journal,
  lockClosed,
  refresh,
  restaurant,
  settingsOutline,
  sparkles,
} from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { PaywallService } from '../../core/paywall/paywall.service';
import { HealthDisclaimer } from '../../shared/components/health-disclaimer';
import { ErrorView, LoadingView } from '../../shared/components/state-views';
import { NutritionStore } from './nutrition.store';

interface Teaser {
  feature: Feature;
  icon: string;
  addOn: boolean;
}

const TEASERS: Teaser[] = [
  { feature: 'MEAL_PLAN', icon: 'restaurant', addOn: false },
  { feature: 'RECIPES', icon: 'journal', addOn: true },
  { feature: 'FOOD_LOG', icon: 'flask', addOn: true },
];

@Component({
  selector: 'corner-nutrition-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonBadge,
    IonIcon,
    IonSpinner,
    TranslatePipe,
    HealthDisclaimer,
    LoadingView,
    ErrorView,
  ],
  providers: [NutritionStore],
  templateUrl: './nutrition.page.html',
  styleUrl: './nutrition.page.scss',
})
export class NutritionPage implements OnInit {
  protected readonly store = inject(NutritionStore);
  protected readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);
  protected readonly teasers = TEASERS;

  constructor() {
    addIcons({
      calculator,
      checkmarkCircle,
      chevronForward,
      flask,
      journal,
      lockClosed,
      refresh,
      restaurant,
      settingsOutline,
      sparkles,
    });
  }

  ngOnInit(): void {
    void this.store.load();
  }

  async onRefresh(ev: Event): Promise<void> {
    await this.store.load({ silent: true });
    await (ev.target as unknown as { complete(): Promise<void> }).complete();
  }

  async generate(): Promise<void> {
    const kind = this.store.view()?.kind === 'CALCULATED' && this.store.canCalculate();
    const res = await this.store.generate(kind ? 'CALCULATED' : 'GENERAL');
    await this.notify(res, 'nutrition.toast.generated');
  }

  async calculate(): Promise<void> {
    await this.notify(await this.store.calculate(), 'nutrition.toast.calculated');
  }

  goOnboarding(): void {
    void this.router.navigateByUrl('/onboarding');
  }

  async openTeaser(t: Teaser): Promise<void> {
    if (!this.me.has(t.feature)) {
      this.paywall.open(t.feature);
      return;
    }
    await this.toast('nutrition.teasers.soon');
  }

  private async notify(res: string, okKey: string): Promise<void> {
    if (res === 'ok') await this.toast(okKey);
    else if (res === 'error') {
      const err = this.store.actionError();
      if (err) await this.toast(err.i18nKey, 'danger');
    }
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
