import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ActivityLevels,
  DietRestrictions,
  Levels,
  Sexes,
  TrainingGoals,
  type DietRestriction,
  type EquipmentDto,
  type Level,
  type SportDto,
} from '@corner/shared';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonCheckbox } from '@ionic/angular/ion-checkbox';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonProgressBar } from '@ionic/angular/ion-progress-bar';
import { IonRadio } from '@ionic/angular/ion-radio';
import { IonRadioGroup } from '@ionic/angular/ion-radio-group';
import { IonRange } from '@ionic/angular/ion-range';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToggle } from '@ionic/angular/ion-toggle';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { alertCircle, barbellOutline, informationCircle, lockClosed } from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';
import { PaywallService } from '../../core/paywall/paywall.service';
import { ErrorView, LoadingView } from '../../shared/components/state-views';
import { OnboardingFlow } from './onboarding.flow';
import {
  INJURIES_MAX,
  PROFILE_STEPS,
  RANGES,
  buildProfileForm,
  numericErrorKey,
  patchProfileForm,
  selectableSports,
  setSportLevel,
  stepForApiError,
  toProfileDto,
  toggleEquipment,
  toggleSport,
  toggleValue,
} from './profile-form';

/** Paso 2: perfil de deportista en pasos cortos. También sirve para editarlo (/onboarding/profile). */
@Component({
  selector: 'corner-profile-wizard-page',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonProgressBar,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonTextarea,
    IonSegment,
    IonSegmentButton,
    IonRadioGroup,
    IonRadio,
    IonRange,
    IonCheckbox,
    IonSelect,
    IonSelectOption,
    IonToggle,
    IonButton,
    IonIcon,
    IonSpinner,
    TranslatePipe,
    LoadingView,
    ErrorView,
  ],
  templateUrl: './profile-wizard.page.html',
  styleUrl: './onboarding.scss',
})
export class ProfileWizardPage {
  private readonly flow = inject(OnboardingFlow);
  private readonly catalog = inject(CatalogApi);
  private readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly content = viewChild(IonContent);

  readonly steps = PROFILE_STEPS;
  readonly ranges = RANGES;
  readonly injuriesMax = INJURIES_MAX;
  readonly sexes = Sexes;
  readonly levels = Levels;
  readonly goals = TrainingGoals;
  readonly activityLevels = ActivityLevels;
  readonly diets = DietRestrictions;

  readonly form = buildProfileForm();
  readonly loading = signal(true);
  readonly loadError = signal<ApiError | null>(null);
  readonly saveError = signal<ApiError | null>(null);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly regenerate = signal(true);
  readonly step = signal(0);
  readonly sports = signal<SportDto[]>([]);
  readonly equipmentList = signal<EquipmentDto[]>([]);

  readonly stepName = computed(() => this.steps[this.step()]);
  readonly isLast = computed(() => this.step() === this.steps.length - 1);
  readonly progress = computed(() => (this.step() + 1) / this.steps.length);
  readonly canUseDiet = computed(() => this.me.features().has('DIET_RESTRICTIONS'));

  private readonly c = {
    sports: this.form.controls.sports.controls.sports,
    equipment: this.form.controls.equipment.controls.equipment,
    diet: this.form.controls.health.controls.dietRestrictions,
    notes: this.form.controls.health.controls.injuriesNotes,
  };
  readonly selectedSports = toSignal(this.c.sports.valueChanges, {
    initialValue: this.c.sports.value,
  });
  readonly selectedEquipment = toSignal(this.c.equipment.valueChanges, {
    initialValue: this.c.equipment.value,
  });
  readonly selectedDiet = toSignal(this.c.diet.valueChanges, { initialValue: this.c.diet.value });
  readonly notes = toSignal(this.c.notes.valueChanges, { initialValue: '' });
  readonly hasFullGym = computed(() => this.selectedEquipment().includes('FULL_GYM'));

  constructor() {
    addIcons({ alertCircle, barbellOutline, informationCircle, lockClosed });
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [sports, equipment, profile] = await Promise.all([
        this.catalog.sports(),
        this.catalog.equipment(),
        this.flow.loadProfile(),
        this.me.ensure().catch(() => null),
      ]);
      this.sports.set(selectableSports(sports));
      this.equipmentList.set(equipment);
      if (profile) {
        patchProfileForm(this.form, profile, { sports: this.sports(), equipment });
        this.editing.set(true);
      }
    } catch (e) {
      const err = ApiError.from(e);
      if (err.reason === 'HEALTH_CONSENT_REQUIRED') {
        this.auth.patchUser({ hasHealthConsent: false });
        await this.router.navigateByUrl('/onboarding', { replaceUrl: true });
        return;
      }
      this.loadError.set(err);
    } finally {
      this.loading.set(false);
    }
  }

  // --- Navegación entre pasos ---

  async next(): Promise<void> {
    const group = this.form.controls[this.stepName()];
    group.markAllAsTouched();
    if (group.invalid) return;
    if (this.isLast()) return this.submit();
    this.goTo(this.step() + 1);
  }

  back(): void {
    if (this.step() > 0) this.goTo(this.step() - 1);
  }

  private goTo(i: number): void {
    this.step.set(i);
    void this.content()?.scrollToTop(200);
  }

  // --- Selecciones ---

  isSportSelected(code: string): boolean {
    return this.selectedSports().some((s) => s.code === code);
  }

  sportLevel(code: string): Level {
    return this.selectedSports().find((s) => s.code === code)?.level ?? 'BEGINNER';
  }

  onToggleSport(code: string): void {
    const level = this.form.controls.training.controls.level.value ?? 'BEGINNER';
    this.c.sports.setValue(toggleSport(this.c.sports.value, code, level));
    this.c.sports.markAsTouched();
  }

  onSportLevel(code: string, level: Level): void {
    this.c.sports.setValue(setSportLevel(this.c.sports.value, code, level));
  }

  onToggleEquipment(code: string): void {
    this.c.equipment.setValue(toggleEquipment(this.c.equipment.value, code));
  }

  onToggleDiet(code: DietRestriction): void {
    if (!this.canUseDiet()) return this.openDietPaywall();
    this.c.diet.setValue(toggleValue(this.c.diet.value, code));
  }

  openDietPaywall(): void {
    this.paywall.open('DIET_RESTRICTIONS');
  }

  // --- Errores ---

  numericError(group: 'body' | 'schedule', name: string): string {
    const ctrl = this.form.get([group, name]);
    return numericErrorKey(ctrl?.errors) ?? 'onboarding.validation.invalid';
  }

  sportsInvalid(): boolean {
    return this.c.sports.touched && this.c.sports.invalid;
  }

  radioInvalid(name: 'sex' | 'level' | 'goal' | 'activityLevel'): boolean {
    const ctrl =
      name === 'sex'
        ? this.form.controls.body.controls.sex
        : this.form.controls.training.controls[name];
    return ctrl.touched && ctrl.invalid;
  }

  // --- Guardado ---

  async submit(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const firstInvalid = this.steps.findIndex((s) => this.form.controls[s].invalid);
      if (firstInvalid >= 0) this.goTo(firstInvalid);
      return;
    }
    this.saving.set(true);
    this.saveError.set(null);
    const generate = !this.editing() || this.regenerate();
    try {
      await this.flow.save(toProfileDto(this.form, this.canUseDiet()), generate);
      // Si el plan no se pudo generar, la pantalla del plan ofrece generarlo.
      await this.router.navigateByUrl(generate ? '/tabs/plan' : '/settings', { replaceUrl: true });
    } catch (e) {
      const err = ApiError.from(e);
      if (err.reason === 'HEALTH_CONSENT_REQUIRED') {
        this.auth.patchUser({ hasHealthConsent: false });
        await this.router.navigateByUrl('/onboarding', { replaceUrl: true });
        return;
      }
      this.saveError.set(err);
      const target = stepForApiError(err.reason, err.details);
      if (target !== null) this.goTo(target);
    } finally {
      this.saving.set(false);
    }
  }
}
