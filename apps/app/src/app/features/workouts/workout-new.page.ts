import { Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { ReactiveFormsModule, type AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { ExerciseSummaryDto, MeasureType } from '@corner/shared';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonCardHeader } from '@ionic/angular/ion-card-header';
import { IonCardSubtitle } from '@ionic/angular/ion-card-subtitle';
import { IonCardTitle } from '@ionic/angular/ion-card-title';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonNote } from '@ionic/angular/ion-note';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  add,
  addCircleOutline,
  closeCircle,
  removeCircleOutline,
  search,
  warning,
} from 'ionicons/icons';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi, WorkoutsApi } from '../../core/api/corner-api';
import { EmptyView, LoadingView } from '../../shared/components/state-views';
import { estimateSessionMinutes } from '../plan/plan-view';
import { PlanStore } from '../plan/plan.store';
import {
  createExercise,
  createSet,
  createWorkoutForm,
  fieldsFor,
  MAX_NOTES,
  MAX_SETS_PER_EXERCISE,
  prefillFromSession,
  toLocalInput,
  toNum,
  toWorkoutInput,
  WORKOUT_LIMITS,
  type ExerciseGroup,
  type SetField,
} from './workout-form';

const SEARCH_DEBOUNCE_MS = 300;

/** Nuevo registro de entrenamiento, opcionalmente prerrellenado con una sesión del plan (?sessionId=). */
@Component({
  selector: 'corner-workout-new-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonFooter,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
    IonNote,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonModal,
    IonSearchbar,
    IonSpinner,
    TranslatePipe,
    LoadingView,
    EmptyView,
  ],
  templateUrl: './workout-new.page.html',
  styleUrl: './workout-new.page.scss',
})
export class WorkoutNewPage implements OnInit {
  /** Query param opcional ?sessionId= (sesión del plan activo). */
  readonly sessionId = input<string | undefined>();

  private readonly workouts = inject(WorkoutsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly plan = inject(PlanStore);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);

  readonly form = createWorkoutForm();
  protected readonly limits = WORKOUT_LIMITS;
  protected readonly maxNotes = MAX_NOTES;
  protected readonly maxSets = MAX_SETS_PER_EXERCISE;
  protected readonly rpeOptions = Array.from({ length: 10 }, (_, i) => i + 1);
  protected readonly feelingOptions = [1, 2, 3, 4, 5];
  protected readonly nowMax = toLocalInput(new Date(Date.now() + 24 * 3600_000));

  /** Sesión del plan enlazada (null si no hay o ya no existe en el plan). */
  readonly linkedSession = signal<string | null>(null);
  readonly prefilling = signal(false);
  readonly sessionMissing = signal(false);
  readonly saving = signal(false);
  readonly limitReached = signal(false);
  readonly submitError = signal<ApiError | null>(null);

  readonly searchOpen = signal(false);
  readonly searching = signal(false);
  readonly query = signal('');
  readonly results = signal<ExerciseSummaryDto[]>([]);
  readonly searchError = signal<ApiError | null>(null);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private searchSeq = 0;

  constructor() {
    addIcons({ add, addCircleOutline, removeCircleOutline, closeCircle, search, warning });
    inject(DestroyRef).onDestroy(() => {
      if (this.searchTimer) clearTimeout(this.searchTimer);
    });
  }

  get exercises() {
    return this.form.controls.exercises;
  }

  ngOnInit(): void {
    const id = this.sessionId();
    if (id) void this.prefill(id);
  }

  async prefill(id: string): Promise<void> {
    this.prefilling.set(true);
    try {
      await this.plan.load();
      const session = this.plan.session(id);
      if (!session) {
        this.sessionMissing.set(true);
        return;
      }
      prefillFromSession(this.form, session);
      this.form.controls.durationMin.setValue(estimateSessionMinutes(session));
      this.linkedSession.set(session.id);
    } catch {
      this.sessionMissing.set(true);
    } finally {
      this.prefilling.set(false);
    }
  }

  fields(measure: MeasureType): SetField[] {
    return fieldsFor(measure);
  }

  /** Error de rango para mostrar bajo un campo tocado. */
  rangeError(c: AbstractControl): { min: number; max: number } | null {
    if (!c.touched && !c.dirty) return null;
    return (c.errors?.['range'] as { min: number; max: number } | undefined) ?? null;
  }

  addSet(ex: ExerciseGroup): void {
    const sets = ex.controls.sets;
    if (sets.length >= MAX_SETS_PER_EXERCISE) return;
    // Copia la última serie para agilizar el registro.
    const last = sets.length ? sets.at(sets.length - 1).getRawValue() : null;
    sets.push(
      createSet(
        last
          ? {
              reps: toNum(last.reps),
              weightKg: toNum(last.weightKg),
              seconds: toNum(last.seconds),
              rounds: toNum(last.rounds),
              rpe: toNum(last.rpe),
            }
          : {},
      ),
    );
    this.exercises.updateValueAndValidity();
  }

  removeSet(ex: ExerciseGroup, i: number): void {
    ex.controls.sets.removeAt(i);
    if (ex.controls.sets.length === 0) this.removeExercise(this.exercises.controls.indexOf(ex));
    this.exercises.updateValueAndValidity();
  }

  removeExercise(i: number): void {
    if (i >= 0) this.exercises.removeAt(i);
  }

  openSearch(): void {
    this.searchOpen.set(true);
    if (!this.results().length) void this.runSearch('');
  }

  onSearch(ev: Event): void {
    const q = ((ev as CustomEvent<{ value?: string | null }>).detail.value ?? '').trim();
    this.query.set(q);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.runSearch(q), SEARCH_DEBOUNCE_MS);
  }

  async runSearch(q: string): Promise<void> {
    const seq = ++this.searchSeq;
    this.searching.set(true);
    this.searchError.set(null);
    try {
      const page = await this.catalog.exercises({ q: q || null, pageSize: 30 });
      if (seq === this.searchSeq) this.results.set(page.items);
    } catch (e) {
      if (seq === this.searchSeq) this.searchError.set(ApiError.from(e));
    } finally {
      if (seq === this.searchSeq) this.searching.set(false);
    }
  }

  pickExercise(e: ExerciseSummaryDto): void {
    this.exercises.push(createExercise(e));
    this.searchOpen.set(false);
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.submitError.set(null);
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    try {
      const saved = await this.workouts.log(toWorkoutInput(this.form, this.linkedSession()));
      const toast = await this.toasts.create({
        message: this.translate.instant('workouts.new.saved') as string,
        duration: 2000,
        color: 'success',
        position: 'top',
      });
      await toast.present();
      await this.router.navigate(['/tabs/workouts', saved.id], { replaceUrl: true });
    } catch (e) {
      const err = ApiError.from(e);
      // 402: el interceptor ya abre el paywall; además explicamos cómo liberar espacio.
      if (err.reason === 'WORKOUT_LOG_LIMIT') this.limitReached.set(true);
      else this.submitError.set(err);
    } finally {
      this.saving.set(false);
    }
  }
}
