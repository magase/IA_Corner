import { Component, computed, input, output, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward } from 'ionicons/icons';
import { formatMonth, monthGrid, type WorkoutSummary } from './workouts-view';

/** Calendario mensual de entrenamientos (premium). Emite el día seleccionado (YYYY-MM-DD). */
@Component({
  selector: 'corner-workout-calendar',
  imports: [IonButton, IonIcon, TranslatePipe],
  template: `
    <div class="head">
      <ion-button
        fill="clear"
        (click)="shift(-1)"
        [attr.aria-label]="'workouts.calendar.prev' | translate"
      >
        <ion-icon slot="icon-only" name="chevron-back" aria-hidden="true" />
      </ion-button>
      <h2 aria-live="polite">{{ title() }}</h2>
      <ion-button
        fill="clear"
        (click)="shift(1)"
        [attr.aria-label]="'workouts.calendar.next' | translate"
      >
        <ion-icon slot="icon-only" name="chevron-forward" aria-hidden="true" />
      </ion-button>
    </div>
    <div class="grid" role="grid">
      <div class="row" role="row">
        @for (d of weekdays; track d) {
          <span class="dow" role="columnheader">{{
            'workouts.calendar.dow.' + d | translate
          }}</span>
        }
      </div>
      @for (week of weeks(); track week[0].key) {
        <div class="row" role="row">
          @for (day of week; track day.key) {
            <button
              type="button"
              role="gridcell"
              class="day"
              [class.out]="!day.inMonth"
              [class.today]="day.isToday"
              [class.has]="day.count > 0"
              [class.selected]="day.key === selected()"
              [disabled]="day.count === 0"
              [attr.aria-label]="
                day.key + ' · ' + ('workouts.calendar.count' | translate: { count: day.count })
              "
              (click)="pick.emit(day.key === selected() ? null : day.key)"
            >
              {{ day.day }}
              @if (day.count > 0) {
                <span class="dot" aria-hidden="true"></span>
              }
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding: 0 12px 8px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
      text-transform: capitalize;
    }
    .row {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 4px;
      margin-bottom: 4px;
    }
    .dow {
      text-align: center;
      font-size: 0.75rem;
      color: var(--ion-color-medium);
      padding: 4px 0;
    }
    .day {
      position: relative;
      aspect-ratio: 1;
      border-radius: 10px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ion-text-color);
      font: inherit;
      opacity: 0.85;
    }
    .day:disabled {
      opacity: 0.55;
    }
    .day.out {
      opacity: 0.3;
    }
    .day.today {
      border-color: var(--ion-color-primary);
    }
    .day.has {
      background: rgba(var(--ion-color-tertiary-rgb), 0.18);
      opacity: 1;
      font-weight: 600;
    }
    .day.selected {
      background: var(--ion-color-tertiary);
      color: var(--ion-color-tertiary-contrast);
    }
    .dot {
      position: absolute;
      bottom: 5px;
      left: 50%;
      width: 5px;
      height: 5px;
      margin-left: -2.5px;
      border-radius: 50%;
      background: var(--ion-color-primary);
    }
  `,
})
export class WorkoutCalendar {
  readonly items = input<readonly WorkoutSummary[]>([]);
  readonly lang = input('es');
  readonly selected = input<string | null>(null);
  readonly pick = output<string | null>();

  protected readonly weekdays = [1, 2, 3, 4, 5, 6, 7];
  private readonly cursor = signal(new Date());
  readonly weeks = computed(() => {
    const c = this.cursor();
    return monthGrid(c.getFullYear(), c.getMonth(), this.items(), new Date());
  });
  readonly title = computed(() => {
    const c = this.cursor();
    return formatMonth(c.getFullYear(), c.getMonth(), this.lang());
  });

  constructor() {
    addIcons({ chevronBack, chevronForward });
  }

  shift(delta: number): void {
    const c = this.cursor();
    this.cursor.set(new Date(c.getFullYear(), c.getMonth() + delta, 1));
    this.pick.emit(null);
  }
}
