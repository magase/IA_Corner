import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { lockClosed } from 'ionicons/icons';
import { PaywallService } from '../../core/paywall/paywall.service';

/** Hoja inferior que aparece ante cualquier 402. El motivo concreto se traduce con premium.reasons.<REASON>. */
@Component({
  selector: 'corner-paywall-sheet',
  imports: [IonModal, IonContent, IonButton, IonIcon, TranslatePipe],
  template: `
    <ion-modal
      [isOpen]="paywall.isOpen()"
      (didDismiss)="paywall.close()"
      [initialBreakpoint]="0.5"
      [breakpoints]="[0, 0.5, 0.8]"
    >
      <ng-template>
        <ion-content class="ion-padding">
          <div class="paywall">
            <ion-icon name="lock-closed" color="warning" aria-hidden="true" />
            <h2>{{ 'premium.sheet.title' | translate }}</h2>
            <p>{{ 'premium.reasons.' + (paywall.reason() ?? 'DEFAULT') | translate }}</p>
            <ion-button expand="block" color="warning" (click)="goPremium()">
              {{ 'premium.sheet.cta' | translate }}
            </ion-button>
            <ion-button expand="block" fill="clear" color="medium" (click)="paywall.close()">
              {{ 'common.actions.close' | translate }}
            </ion-button>
          </div>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .paywall {
      text-align: center;
      padding-top: 8px;
    }
    .paywall ion-icon {
      font-size: 40px;
    }
  `,
})
export class PaywallSheet {
  protected readonly paywall = inject(PaywallService);
  private readonly router = inject(Router);

  constructor() {
    addIcons({ lockClosed });
  }

  goPremium(): void {
    const reason = this.paywall.reason();
    this.paywall.close();
    void this.router.navigate(['/premium'], reason ? { queryParams: { reason } } : {});
  }
}
