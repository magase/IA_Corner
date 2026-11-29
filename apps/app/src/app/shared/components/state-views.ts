import { Component, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import type { ApiError } from '../../core/api/api-error';

/** Carga / error / vacío reutilizables. */
@Component({
  selector: 'corner-loading',
  imports: [IonSpinner],
  template: `<div class="state"><ion-spinner name="crescent" color="primary" /></div>`,
  styles: `
    .state {
      display: flex;
      justify-content: center;
      padding: 48px 0;
    }
  `,
})
export class LoadingView {}

@Component({
  selector: 'corner-error',
  imports: [IonButton, TranslatePipe],
  template: `
    <div class="state" role="alert">
      <p>{{ error()?.i18nKey ?? 'errors.UNKNOWN_ERROR' | translate }}</p>
      <ion-button fill="outline" (click)="retry.emit()">{{
        'common.actions.retry' | translate
      }}</ion-button>
    </div>
  `,
  styles: `
    .state {
      text-align: center;
      padding: 32px 16px;
    }
  `,
})
export class ErrorView {
  readonly error = input<ApiError | null>(null);
  readonly retry = output<void>();
}

@Component({
  selector: 'corner-empty',
  template: `<div class="state"><ng-content /></div>`,
  styles: `
    .state {
      text-align: center;
      padding: 32px 16px;
      color: var(--ion-color-medium);
    }
  `,
})
export class EmptyView {}
