import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonItem } from '@ionic/angular/ion-item';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { pause, play, refresh } from 'ionicons/icons';
import {
  clock,
  initialState,
  isValidConfig,
  tick,
  TIMER_LIMITS,
  totalSeconds,
  type TimerConfig,
  type TimerState,
} from './round-timer.engine';

const intCtrl = (value: number, min: number, max: number) =>
  new FormControl(value, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(min),
      Validators.max(max),
      Validators.pattern(/^\d+$/),
    ],
  });

/** Temporizador de rounds (premium): duración del round, descanso y número de rounds. */
@Component({
  selector: 'corner-round-timer',
  imports: [
    ReactiveFormsModule,
    IonList,
    IonItem,
    IonInput,
    IonButton,
    IonIcon,
    IonNote,
    TranslatePipe,
  ],
  template: `
    <div
      class="display"
      [class.work]="state().phase === 'work'"
      [class.rest]="state().phase === 'rest'"
      [class.done]="state().phase === 'done'"
    >
      <p class="phase" aria-live="polite">{{ 'plan.timer.phase.' + state().phase | translate }}</p>
      <p class="clock" role="timer" [attr.aria-label]="'plan.timer.remaining' | translate">
        {{ display() }}
      </p>
      <p class="round">
        {{ 'plan.timer.roundOf' | translate: { round: state().round, rounds: config().rounds } }}
      </p>
    </div>

    <div class="controls">
      @if (running()) {
        <ion-button color="medium" (click)="pause()">
          <ion-icon slot="start" name="pause" aria-hidden="true" />
          {{ 'plan.timer.pause' | translate }}
        </ion-button>
      } @else {
        <ion-button
          color="primary"
          (click)="start()"
          [disabled]="form.invalid || state().phase === 'done'"
        >
          <ion-icon slot="start" name="play" aria-hidden="true" />
          {{ (state().phase === 'ready' ? 'plan.timer.start' : 'plan.timer.resume') | translate }}
        </ion-button>
      }
      <ion-button fill="outline" color="tertiary" (click)="reset()">
        <ion-icon slot="start" name="refresh" aria-hidden="true" />
        {{ 'plan.timer.reset' | translate }}
      </ion-button>
    </div>

    <form [formGroup]="form">
      <ion-list inset>
        <ion-item>
          <ion-input
            type="number"
            inputmode="numeric"
            formControlName="roundSec"
            labelPlacement="stacked"
            [label]="'plan.timer.roundSec' | translate"
            [min]="limits.roundSec.min"
            [max]="limits.roundSec.max"
            [readonly]="started()"
          />
        </ion-item>
        <ion-item>
          <ion-input
            type="number"
            inputmode="numeric"
            formControlName="restSec"
            labelPlacement="stacked"
            [label]="'plan.timer.restSec' | translate"
            [min]="limits.restSec.min"
            [max]="limits.restSec.max"
            [readonly]="started()"
          />
        </ion-item>
        <ion-item>
          <ion-input
            type="number"
            inputmode="numeric"
            formControlName="rounds"
            labelPlacement="stacked"
            [label]="'plan.timer.rounds' | translate"
            [min]="limits.rounds.min"
            [max]="limits.rounds.max"
            [readonly]="started()"
          />
        </ion-item>
      </ion-list>
      @if (form.invalid) {
        <ion-note color="danger" class="hint" role="alert">{{
          'plan.timer.invalid' | translate: rangeParams
        }}</ion-note>
      } @else {
        <ion-note class="hint">{{
          'plan.timer.total' | translate: { time: totalLabel() }
        }}</ion-note>
      }
    </form>
  `,
  styles: `
    :host {
      display: block;
    }
    .display {
      text-align: center;
      padding: 24px 16px;
      margin: 16px;
      border-radius: 16px;
      background: var(--ion-card-background);
      border: 2px solid var(--ion-border-color);
      transition: border-color 0.2s;
    }
    .display.work {
      border-color: var(--ion-color-primary);
    }
    .display.rest {
      border-color: var(--ion-color-tertiary);
    }
    .display.done {
      border-color: var(--ion-color-warning);
    }
    .phase {
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-weight: 600;
      color: var(--ion-color-medium);
    }
    .clock {
      margin: 8px 0;
      font-size: 72px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .round {
      margin: 0;
      color: var(--ion-color-medium);
    }
    .controls {
      display: flex;
      justify-content: center;
      gap: 8px;
      padding: 0 16px;
    }
    .hint {
      display: block;
      padding: 0 24px 16px;
    }
  `,
})
export class RoundTimer implements OnInit {
  /** Valores iniciales (p. ej. sugeridos por la sesión). */
  readonly initial = input<TimerConfig>({ roundSec: 180, restSec: 60, rounds: 3 });

  protected readonly limits = TIMER_LIMITS;
  protected readonly rangeParams = {
    roundMin: TIMER_LIMITS.roundSec.min,
    roundMax: TIMER_LIMITS.roundSec.max,
    restMax: TIMER_LIMITS.restSec.max,
    roundsMax: TIMER_LIMITS.rounds.max,
  };
  readonly form = new FormGroup({
    roundSec: intCtrl(180, TIMER_LIMITS.roundSec.min, TIMER_LIMITS.roundSec.max),
    restSec: intCtrl(60, TIMER_LIMITS.restSec.min, TIMER_LIMITS.restSec.max),
    rounds: intCtrl(3, TIMER_LIMITS.rounds.min, TIMER_LIMITS.rounds.max),
  });

  readonly config = signal<TimerConfig>({ roundSec: 180, restSec: 60, rounds: 3 });
  readonly state = signal<TimerState>(initialState(this.config()));
  readonly running = signal(false);
  readonly started = computed(() => this.state().phase !== 'ready' || this.running());
  readonly display = computed(() => clock(this.state().remaining));
  readonly totalLabel = computed(() => clock(totalSeconds(this.config())));

  private handle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    addIcons({ play, pause, refresh });
    inject(DestroyRef).onDestroy(() => this.stopInterval());
    this.form.valueChanges.subscribe(() => {
      if (this.started()) return;
      const c = this.readForm();
      if (c) {
        this.config.set(c);
        this.state.set(initialState(c));
      }
    });
  }

  ngOnInit(): void {
    this.form.setValue({ ...this.initial() });
  }

  start(): void {
    if (this.running() || this.state().phase === 'done') return;
    const c = this.started() ? this.config() : this.readForm();
    if (!c) return;
    this.config.set(c);
    this.running.set(true);
    this.handle = setInterval(() => this.step(), 1000);
  }

  pause(): void {
    this.running.set(false);
    this.stopInterval();
  }

  reset(): void {
    this.pause();
    const c = this.readForm() ?? this.config();
    this.config.set(c);
    this.state.set(initialState(c));
  }

  /** Un segundo de reloj (público para tests). */
  step(): void {
    const prev = this.state();
    const next = tick(prev, this.config());
    this.state.set(next);
    if (next.phase !== prev.phase && prev.phase !== 'ready') this.buzz();
    if (next.phase === 'done') this.pause();
  }

  private readForm(): TimerConfig | null {
    const v = this.form.getRawValue();
    const c = {
      roundSec: Number(v.roundSec),
      restSec: Number(v.restSec),
      rounds: Number(v.rounds),
    };
    return isValidConfig(c) ? c : null;
  }

  private stopInterval(): void {
    if (this.handle !== null) clearInterval(this.handle);
    this.handle = null;
  }

  private buzz(): void {
    try {
      navigator.vibrate?.(300);
    } catch {
      /* sin vibración: no pasa nada */
    }
  }
}
