import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injectable,
  input,
  output,
  signal,
  viewChild,
  afterNextRender,
} from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { TranslatePipe } from '@ngx-translate/core';
import { addIcons } from 'ionicons';
import { logoGoogle } from 'ionicons/icons';
import { LanguageService } from '../../core/i18n/language.service';
import { environment } from '../../../environments/environment';
import { NATIVE_GOOGLE } from './native-google';

/** Tipado mínimo de Google Identity Services. */
interface GoogleCredentialResponse {
  credential: string;
}
interface GoogleAccountsId {
  initialize(cfg: {
    client_id: string;
    callback: (r: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
    use_fedcm_for_prompt?: boolean;
  }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
interface GoogleGlobal {
  accounts: { id: GoogleAccountsId };
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';

/** Carga el script de Google Identity Services una sola vez y bajo demanda. */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityLoader {
  private loading: Promise<GoogleAccountsId> | null = null;

  readonly clientId = environment.googleClientId;

  /** Solo en web: dentro del WebView nativo se usa `NativeGoogleSignIn`. */
  get enabled(): boolean {
    return !Capacitor.isNativePlatform() && this.clientId.trim().length > 0;
  }

  load(): Promise<GoogleAccountsId> {
    this.loading ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const existing = (window as unknown as { google?: GoogleGlobal }).google;
      if (existing?.accounts?.id) return resolve(existing.accounts.id);
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        const g = (window as unknown as { google?: GoogleGlobal }).google;
        if (g?.accounts?.id) resolve(g.accounts.id);
        else reject(new Error('GIS unavailable'));
      };
      script.onerror = () => {
        this.loading = null;
        script.remove();
        reject(new Error('GIS failed to load'));
      };
      document.head.appendChild(script);
    });
    return this.loading;
  }
}

/**
 * Botón de Google. En web, el botón oficial de Google Identity Services; en iOS/Android,
 * un botón propio que abre el SDK nativo. Oculto si no hay client ID para la plataforma.
 */
@Component({
  selector: 'corner-google-button',
  imports: [TranslatePipe, IonButton, IonIcon],
  template: `
    @if (loader.enabled || native.enabled) {
      <div class="divider" aria-hidden="true">
        <span>{{ 'auth.google.or' | translate }}</span>
      </div>
      @if (native.enabled) {
        <ion-button
          expand="block"
          fill="outline"
          color="light"
          [disabled]="busy()"
          (click)="nativeSignIn()"
        >
          <ion-icon slot="start" name="logo-google" aria-hidden="true" />
          {{ 'auth.google.button' | translate }}
        </ion-button>
      } @else {
        <div #host class="google-host" [attr.aria-label]="'auth.google.button' | translate"></div>
      }
      @if (failed()) {
        <p class="error" role="alert">{{ 'auth.google.unavailable' | translate }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 20px 0 16px;
      color: var(--ion-color-medium);
      font-size: 0.85rem;
    }
    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--ion-border-color, #2a2a2e);
    }
    .google-host {
      display: flex;
      justify-content: center;
      min-height: 44px;
    }
    .error {
      text-align: center;
      color: var(--ion-color-danger);
      font-size: 0.85rem;
    }
  `,
})
export class GoogleButton {
  protected readonly loader = inject(GoogleIdentityLoader);
  private readonly lang = inject(LanguageService);
  private readonly host = viewChild<ElementRef<HTMLElement>>('host');
  private destroyed = false;

  /** 'signin_with' | 'signup_with' | 'continue_with' */
  readonly text = input<'signin_with' | 'signup_with' | 'continue_with'>('continue_with');
  readonly credential = output<string>();
  protected readonly failed = signal(false);
  protected readonly native = inject(NATIVE_GOOGLE);
  protected readonly busy = signal(false);

  constructor() {
    addIcons({ logoGoogle });
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    afterNextRender(() => void this.render());
  }

  protected async nativeSignIn(): Promise<void> {
    this.failed.set(false);
    this.busy.set(true);
    try {
      const idToken = await this.native.signIn();
      if (idToken && !this.destroyed) this.credential.emit(idToken);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  private async render(): Promise<void> {
    if (!this.loader.enabled) return;
    try {
      const gis = await this.loader.load();
      const el = this.host()?.nativeElement;
      if (this.destroyed || !el) return;
      gis.initialize({
        client_id: this.loader.clientId,
        callback: (r) => {
          if (!this.destroyed && r.credential) this.credential.emit(r.credential);
        },
        ux_mode: 'popup',
      });
      gis.renderButton(el, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: this.text(),
        locale: this.lang.current(),
        width: Math.min(el.clientWidth || 320, 400),
      });
    } catch {
      this.failed.set(true);
    }
  }
}
