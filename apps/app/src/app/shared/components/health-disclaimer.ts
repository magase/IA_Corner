import { Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonNote } from '@ionic/angular/ion-note';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { medkit } from 'ionicons/icons';

/** Aviso obligatorio en nutrición y suplementos. */
@Component({
  selector: 'corner-health-disclaimer',
  imports: [IonNote, IonIcon, TranslatePipe],
  template: `
    <ion-note class="corner-disclaimer" role="note">
      <ion-icon name="medkit" aria-hidden="true" />
      {{
        (kind() === 'supplement' ? 'common.disclaimer.supplement' : 'common.disclaimer.nutrition')
          | translate
      }}
    </ion-note>
  `,
  styles: `
    :host {
      display: block;
      margin: 12px 0;
    }
    ion-icon {
      vertical-align: middle;
      margin-right: 4px;
    }
  `,
})
export class HealthDisclaimer {
  readonly kind = input<'nutrition' | 'supplement'>('nutrition');
  constructor() {
    addIcons({ medkit });
  }
}
