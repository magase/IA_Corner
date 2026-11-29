import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  type ApplicationConfig,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { DEFAULT_LOCALE } from '@corner/shared';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateMultiHttpLoader } from '@ngx-translate/http-loader';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { languageInterceptor } from './core/i18n/language.interceptor';
import { LanguageService } from './core/i18n/language.service';
import { I18N_NAMESPACES } from './core/i18n/namespaces';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([languageInterceptor, authInterceptor])),
    provideTranslateService({
      fallbackLang: DEFAULT_LOCALE,
      loader: provideTranslateMultiHttpLoader({
        resources: I18N_NAMESPACES.map((ns) => ({ prefix: '/i18n/', suffix: `/${ns}.json` })),
      }),
    }),
    provideAppInitializer(() => inject(LanguageService).init()),
  ],
};
