import { Component } from '@angular/core';
import { IonApp } from '@ionic/angular/ion-app';
import { IonRouterOutlet } from '@ionic/angular/ion-router-outlet';
import { PaywallSheet } from './shared/components/paywall-sheet';

@Component({
  selector: 'corner-root',
  imports: [IonApp, IonRouterOutlet, PaywallSheet],
  template: `
    <ion-app>
      <ion-router-outlet />
      <corner-paywall-sheet />
    </ion-app>
  `,
})
export class App {}
