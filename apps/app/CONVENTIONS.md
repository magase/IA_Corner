# Corner app — Convenciones

App Angular 21 (standalone, zoneless, signals) + Ionic 9 + Capacitor 8. Tema oscuro rojo/negro/verde militar.

## Estructura

- `src/app/core/` — infraestructura compartida (NO duplicar):
  - `api/corner-api.ts`: `AccountApi`, `CatalogApi`, `PlansApi`, `WorkoutsApi` (promesas tipadas con `@corner/shared`).
  - `api/api-error.ts`: todos los errores llegan como `ApiError` (`status`, `code`, `reason`, `details`, `i18nKey`).
  - `auth/auth.service.ts`: sesión en memoria (`user()`, `isAuthenticated()`, `login`, `register`, `loginWithGoogle`, `logout`, `patchUser`).
  - `account/me.store.ts`: `MeStore` (`me()`, `has(feature)`, `isPremium()`, `workoutLimit()`, `load()`).
  - `paywall/paywall.service.ts`: el interceptor abre el paywall ante cualquier 402. No lo abras a mano salvo para bloquear una función premium antes de llamar a la API (`paywall.open('ROUND_TIMER')`).
  - `i18n/language.service.ts`: idioma actual (`current()`), `use(lang)`.
- `src/app/shared/components/`: `corner-health-disclaimer` (obligatorio en nutrición y suplementos), `corner-loading`, `corner-error`, `corner-empty`.
- `src/app/features/<feature>/`: cada feature es dueña de su carpeta y exporta sus rutas en `<feature>.routes.ts`.

## Componentes

- Standalone, `ChangeDetectionStrategy` por defecto (zoneless): estado con `signal`/`computed`, entradas con `input()`, salidas con `output()`. Control flow `@if/@for`.
- Selector con prefijo `corner-` (lint). Páginas: `XxxPage` en `xxx.page.ts`.
- Ionic: importa cada componente desde su subpath, p. ej. `import { IonContent } from '@ionic/angular/ion-content'` (y `IonTabBar` desde `@ionic/angular/ion-tab-bar`). Iconos con `addIcons({ ... })` de `ionicons` e `ionicons/icons`.
- Formularios: Reactive Forms (`@angular/forms`) con validadores equivalentes a los de la API.
- Accesibilidad: etiquetas en todos los inputs, `aria-hidden` en iconos decorativos, contraste del tema.

## Textos (i18n)

- Nunca texto fijo en plantillas: `{{ 'plan.title' | translate }}` (`TranslatePipe` de `@ngx-translate/core`).
- Cada feature tiene su fichero `public/i18n/{es,en}/<namespace>.json` con claves bajo `<namespace>.` — solo editas los tuyos.
- Compartidos (no editar): `common.*`, `errors.*` (por `reason` de la API), `domain.*` (etiquetas de enums: `domain.goal.CONDITIONING`, `domain.muscle.GLUTES`, `domain.weekday.1`, `domain.focus.POWER`, `domain.block.MAIN`, `domain.equipment.HEAVY_BAG`, `domain.wikiCategory.SUPPLEMENT`, `domain.evidence.STRONG`, `domain.wada.PERMITTED`, `domain.diet.VEGAN`, etc.).
- Español de España (tuteo) y inglés natural.

## Errores y estados

- Envuelve cargas en `try/catch` y muestra `corner-error` con el `ApiError`; vacíos con `corner-empty`.
- `reason` relevantes: `HEALTH_CONSENT_REQUIRED`/`PROFILE_NOT_FOUND` → enviar a `/onboarding`; `PLAN_NOT_FOUND` → CTA para generar.

## Reglas de producto

- Gratis vs premium: consulta `MeStore.has('ROUND_TIMER' | 'CALENDAR' | 'MACRO_CALCULATOR' | ...)`. Lo premium se muestra con candado y abre el paywall (pagos: próximamente).
- Registro: límite gratuito `MeStore.workoutLimit()` (10). Muestra "x/10" y permite borrar.
- Nutrición y suplementos: SIEMPRE `<corner-health-disclaimer>`.
- Nada de corte de peso. Grappling no aparece.

## Tests

- Vitest (`npm test -w @corner/app`). Tests junto al código (`*.spec.ts`), con `TestBed`, `provideHttpClientTesting` y `provideTranslateService()` cuando haga falta.
