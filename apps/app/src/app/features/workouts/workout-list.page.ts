import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFab } from '@ionic/angular/ion-fab';
import { IonFabButton } from '@ionic/angular/ion-fab-button';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInfiniteScroll } from '@ionic/angular/ion-infinite-scroll';
import { IonInfiniteScrollContent } from '@ionic/angular/ion-infinite-scroll-content';
import { IonItem } from '@ionic/angular/ion-item';
import { IonItemOption } from '@ionic/angular/ion-item-option';
import { IonItemOptions } from '@ionic/angular/ion-item-options';
import { IonItemSliding } from '@ionic/angular/ion-item-sliding';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { IonProgressBar } from '@ionic/angular/ion-progress-bar';
import { IonRefresher } from '@ionic/angular/ion-refresher';
import { IonRefresherContent } from '@ionic/angular/ion-refresher-content';
import { IonRouterLink } from '@ionic/angular/ion-router-link';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import {
  add,
  calendarOutline,
  happyOutline,
  list,
  lockClosed,
  pulseOutline,
  timeOutline,
  trash,
  trashOutline,
} from 'ionicons/icons';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { PaywallService } from '../../core/paywall/paywall.service';
import { EmptyView, ErrorView, LoadingView } from '../../shared/components/state-views';
import { WorkoutCalendar } from './workout-calendar';
import { dayKey, formatDateTime } from './workouts-view';
import { WorkoutsStore } from './workouts.store';

type View = 'list' | 'calendar';

/** Historial de entrenamientos: lista paginada, uso del límite gratuito, borrado y calendario (premium). */
@Component({
  selector: 'corner-workout-list-page',
  imports: [
    RouterLink,
    IonRouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonBadge,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonList,
    IonItem,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
    IonLabel,
    IonNote,
    IonProgressBar,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonFab,
    IonFabButton,
    TranslatePipe,
    LoadingView,
    ErrorView,
    EmptyView,
    WorkoutCalendar,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ 'workouts.title' | translate }}</ion-title>
        <ion-buttons slot="end">
          @if (store.usage(); as u) {
            <ion-badge
              [color]="u.full ? 'danger' : 'tertiary'"
              class="usage"
              [attr.aria-label]="
                'workouts.usage.aria' | translate: { used: u.used, limit: u.limit }
              "
            >
              {{ u.used }}/{{ u.limit }}
            </ion-badge>
          }
          <ion-button
            (click)="confirmDeleteAll()"
            [disabled]="store.total() === 0"
            [attr.aria-label]="'workouts.deleteAll.action' | translate"
          >
            <ion-icon slot="icon-only" name="trash-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-segment [value]="view()" (ionChange)="onView($event)">
          <ion-segment-button value="list">
            <ion-icon name="list" aria-hidden="true" />
            <ion-label>{{ 'workouts.view.list' | translate }}</ion-label>
          </ion-segment-button>
          <ion-segment-button value="calendar">
            <ion-icon
              [name]="calendarUnlocked() ? 'calendar-outline' : 'lock-closed'"
              aria-hidden="true"
            />
            <ion-label>
              {{ 'workouts.view.calendar' | translate }}
              @if (!calendarUnlocked()) {
                <span class="sr-only">({{ 'common.premium' | translate }})</span>
              }
            </ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content />
      </ion-refresher>

      @if (store.usage(); as u) {
        <section class="usage-box ion-padding-horizontal" [class.full]="u.full">
          <p>
            {{ 'workouts.usage.text' | translate: { used: u.used, limit: u.limit } }}
            @if (u.full) {
              <strong>{{ 'workouts.usage.full' | translate }}</strong>
            }
          </p>
          <ion-progress-bar [value]="u.ratio" [color]="u.full ? 'danger' : 'tertiary'" />
        </section>
      }

      @if (!store.loaded() && store.loading()) {
        <corner-loading />
      } @else if (!store.loaded() && store.error()) {
        <corner-error [error]="store.error()" (retry)="reload()" />
      } @else if (store.items().length === 0) {
        <corner-empty>
          <ion-icon name="pulse-outline" class="empty-icon" aria-hidden="true" />
          <p>{{ 'workouts.empty.text' | translate }}</p>
          <ion-button routerLink="/tabs/workouts/new">
            <ion-icon slot="start" name="add" aria-hidden="true" />
            {{ 'workouts.actions.new' | translate }}
          </ion-button>
        </corner-empty>
      } @else {
        @if (view() === 'calendar') {
          <corner-workout-calendar
            [items]="store.items()"
            [lang]="lang.current()"
            [selected]="selectedDay()"
            (pick)="selectedDay.set($event)"
          />
        }
        <ion-list>
          @for (w of visible(); track w.id) {
            <ion-item-sliding #slide>
              <ion-item button detail [routerLink]="['/tabs/workouts', w.id]">
                <ion-label>
                  <h3>{{ date(w.performedAt) }}</h3>
                  <p class="meta">
                    @if (w.durationMin !== null) {
                      <span
                        ><ion-icon name="time-outline" aria-hidden="true" />
                        {{ 'workouts.durationValue' | translate: { min: w.durationMin } }}</span
                      >
                    }
                    @if (w.rpe !== null) {
                      <span
                        ><ion-icon name="pulse-outline" aria-hidden="true" />
                        {{ 'workouts.rpeValue' | translate: { rpe: w.rpe } }}</span
                      >
                    }
                    @if (w.feeling !== null) {
                      <span
                        ><ion-icon name="happy-outline" aria-hidden="true" />
                        {{ 'workouts.feeling.' + w.feeling | translate }}</span
                      >
                    }
                  </p>
                  @if (w.notes) {
                    <p class="notes">{{ w.notes }}</p>
                  }
                </ion-label>
                @if (w.sessionId) {
                  <ion-note slot="end" color="tertiary">{{
                    'workouts.fromPlan' | translate
                  }}</ion-note>
                }
              </ion-item>
              <ion-item-options side="end">
                <ion-item-option color="danger" (click)="confirmDelete(w.id, slide)">
                  <ion-icon slot="icon-only" name="trash" aria-hidden="true" />
                  <span class="sr-only">{{ 'common.actions.delete' | translate }}</span>
                </ion-item-option>
              </ion-item-options>
            </ion-item-sliding>
          } @empty {
            <corner-empty>{{ 'workouts.calendar.pickDay' | translate }}</corner-empty>
          }
        </ion-list>
        @if (view() === 'list') {
          <p class="hint">{{ 'workouts.swipeHint' | translate }}</p>
          <ion-infinite-scroll [disabled]="!store.hasMore()" (ionInfinite)="onInfinite($event)">
            <ion-infinite-scroll-content />
          </ion-infinite-scroll>
        }
      }

      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button
          routerLink="/tabs/workouts/new"
          [attr.aria-label]="'workouts.actions.new' | translate"
        >
          <ion-icon name="add" aria-hidden="true" />
        </ion-fab-button>
      </ion-fab>
    </ion-content>
  `,
  styles: `
    .usage {
      margin-right: 4px;
      font-size: 0.85rem;
    }
    .usage-box {
      padding-top: 12px;
      padding-bottom: 8px;
    }
    .usage-box p {
      margin: 0 0 8px;
      font-size: 0.9rem;
      color: var(--ion-color-medium);
    }
    .usage-box.full p strong {
      color: var(--ion-color-danger);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .meta ion-icon {
      vertical-align: -2px;
    }
    .notes {
      font-style: italic;
    }
    .empty-icon {
      font-size: 48px;
      color: var(--ion-color-tertiary);
    }
    .hint {
      text-align: center;
      font-size: 0.8rem;
      color: var(--ion-color-medium);
      padding-bottom: 72px;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class WorkoutListPage implements OnInit {
  protected readonly store = inject(WorkoutsStore);
  protected readonly lang = inject(LanguageService);
  private readonly me = inject(MeStore);
  private readonly paywall = inject(PaywallService);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly translate = inject(TranslateService);

  readonly view = signal<View>('list');
  readonly selectedDay = signal<string | null>(null);
  readonly calendarUnlocked = computed(() => this.me.features().has('CALENDAR'));
  readonly visible = computed(() => {
    const day = this.selectedDay();
    const items = this.store.items();
    if (this.view() !== 'calendar' || !day) return items;
    return items.filter((i) => dayKey(new Date(i.performedAt)) === day);
  });

  private entered = false;

  constructor() {
    addIcons({
      add,
      trash,
      trashOutline,
      list,
      calendarOutline,
      lockClosed,
      timeOutline,
      pulseOutline,
      happyOutline,
    });
  }

  ngOnInit(): void {
    void this.me.ensure().catch(() => undefined);
    void this.reload();
  }

  /** Al volver a la pestaña (p. ej. tras registrar) refrescamos la lista. */
  ionViewWillEnter(): void {
    if (this.entered) void this.reload();
    this.entered = true;
  }

  reload(): Promise<void> {
    return this.view() === 'calendar' ? this.store.loadAll() : this.store.refresh();
  }

  date(iso: string): string {
    return formatDateTime(iso, this.lang.current());
  }

  onView(ev: Event): void {
    const value = (ev as CustomEvent<{ value?: string }>).detail.value as View;
    const seg = ev.target as HTMLIonSegmentElement | null;
    if (value === 'calendar' && !this.calendarUnlocked()) {
      this.paywall.open('CALENDAR');
      if (seg) seg.value = 'list';
      this.view.set('list');
      return;
    }
    this.view.set(value);
    this.selectedDay.set(null);
    if (value === 'calendar') void this.store.loadAll();
  }

  async onRefresh(ev: Event): Promise<void> {
    await Promise.all([this.reload(), this.me.load().catch(() => undefined)]);
    await (ev.target as HTMLIonRefresherElement | null)?.complete();
  }

  async onInfinite(ev: Event): Promise<void> {
    await this.store.loadMore();
    await (ev.target as HTMLIonInfiniteScrollElement | null)?.complete();
  }

  async confirmDelete(id: string, slide?: { close(): Promise<unknown> }): Promise<void> {
    const confirmed = await this.confirm('workouts.delete.title', 'workouts.delete.text');
    await slide?.close();
    if (!confirmed) return;
    try {
      await this.store.remove(id);
      await this.toast('workouts.delete.done');
    } catch (e) {
      await this.toast(ApiError.from(e).i18nKey, 'danger');
    }
  }

  async confirmDeleteAll(): Promise<void> {
    const confirmed = await this.confirm('workouts.deleteAll.title', 'workouts.deleteAll.text', {
      count: this.store.total(),
    });
    if (!confirmed) return;
    try {
      const deleted = await this.store.removeAll();
      await this.toast('workouts.deleteAll.done', 'success', { count: deleted });
    } catch (e) {
      await this.toast(ApiError.from(e).i18nKey, 'danger');
    }
  }

  private async confirm(
    header: string,
    message: string,
    params?: Record<string, unknown>,
  ): Promise<boolean> {
    const t = (k: string, p?: Record<string, unknown>) => this.translate.instant(k, p) as string;
    const alert = await this.alerts.create({
      header: t(header),
      message: t(message, params),
      buttons: [
        { text: t('common.actions.cancel'), role: 'cancel' },
        { text: t('common.actions.delete'), role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'destructive';
  }

  private async toast(key: string, color = 'success', params?: Record<string, unknown>) {
    const toast = await this.toasts.create({
      message: this.translate.instant(key, params) as string,
      duration: 2500,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
