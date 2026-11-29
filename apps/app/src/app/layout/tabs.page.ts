import { Component } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonTabBar } from '@ionic/angular/ion-tab-bar';
import { IonTabButton } from '@ionic/angular/ion-tab-button';
import { IonTabs } from '@ionic/angular/ion-tabs';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { barbell, calendar, library, nutrition, list } from 'ionicons/icons';

@Component({
  selector: 'corner-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, TranslatePipe],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="plan">
          <ion-icon name="calendar" aria-hidden="true" />
          <ion-label>{{ 'common.tabs.plan' | translate }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="workouts">
          <ion-icon name="list" aria-hidden="true" />
          <ion-label>{{ 'common.tabs.workouts' | translate }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="exercises">
          <ion-icon name="barbell" aria-hidden="true" />
          <ion-label>{{ 'common.tabs.exercises' | translate }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="nutrition">
          <ion-icon name="nutrition" aria-hidden="true" />
          <ion-label>{{ 'common.tabs.nutrition' | translate }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="wiki">
          <ion-icon name="library" aria-hidden="true" />
          <ion-label>{{ 'common.tabs.wiki' | translate }}</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  constructor() {
    addIcons({ calendar, list, barbell, nutrition, library });
  }
}
