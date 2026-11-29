import { inject, Injectable, signal } from '@angular/core';
import { DEFAULT_LOCALE, Locales, type Locale } from '@corner/shared';
import { TranslateService } from '@ngx-translate/core';

const KEY = 'corner.lang';

/** Idioma de la interfaz. Solo es una preferencia local; el contenido llega traducido por la API. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  readonly current = signal<Locale>(DEFAULT_LOCALE);

  init(): void {
    this.use(this.detect());
  }

  use(lang: Locale): void {
    this.current.set(lang);
    this.translate.use(lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* almacenamiento no disponible: no pasa nada */
    }
  }

  private detect(): Locale {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && (Locales as readonly string[]).includes(saved)) return saved as Locale;
    } catch {
      /* ignorar */
    }
    const nav = navigator.language?.slice(0, 2);
    return (Locales as readonly string[]).includes(nav) ? (nav as Locale) : DEFAULT_LOCALE;
  }
}
