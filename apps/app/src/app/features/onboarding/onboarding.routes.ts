import type { Routes } from '@angular/router';

/**
 * /onboarding (authGuard en app.routes).
 * - ''        consentimiento de datos de salud (si ya lo dio, salta a /onboarding/profile)
 * - 'profile' asistente del perfil; si ya existe se precarga para editarlo (enlace desde ajustes)
 */
export const ONBOARDING_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./consent.page').then((m) => m.ConsentPage),
  },
  {
    path: 'profile',
    loadComponent: () => import('./profile-wizard.page').then((m) => m.ProfileWizardPage),
  },
];
