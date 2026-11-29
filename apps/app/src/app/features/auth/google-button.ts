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
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/i18n/language.service';
import { environment } from '../../../environments/environment';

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

  get enabled(): boolean {
    return this.clientId.trim().length > 0;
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

/** Botón oficial de Google. Solo se muestra si hay `environment.googleClientId`. */
@Component({
  selector: 'corner-google-button',
  imports: [TranslatePipe],
  template: `
    @if (loader.enabled) {
      <div class="divider" aria-hidden="true">
        <span>{{ 'auth.google.or' | translate }}</span>
      </div>
      <div #host class="google-host" [attr.aria-label]="'auth.google.button' | translate"></div>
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

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    afterNextRender(() => void this.render());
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
