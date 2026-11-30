import type { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/guards';

/**
 * Cada funcionalidad expone sus rutas en features/<nombre>/<nombre>.routes.ts (carga diferida).
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tabs/plan' },
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'onboarding',
    canActivate: [authGuard],
    loadChildren: () =>
      import('./features/onboarding/onboarding.routes').then((m) => m.ONBOARDING_ROUTES),
  },
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'plan' },
      {
        path: 'plan',
        loadChildren: () => import('./features/plan/plan.routes').then((m) => m.PLAN_ROUTES),
      },
      {
        path: 'workouts',
        loadChildren: () =>
          import('./features/workouts/workouts.routes').then((m) => m.WORKOUTS_ROUTES),
      },
      {
        path: 'exercises',
        loadChildren: () =>
          import('./features/exercises/exercises.routes').then((m) => m.EXERCISES_ROUTES),
      },
      {
        path: 'nutrition',
        loadChildren: () =>
          import('./features/nutrition/nutrition.routes').then((m) => m.NUTRITION_ROUTES),
      },
      {
        path: 'wiki',
        loadChildren: () => import('./features/wiki/wiki.routes').then((m) => m.WIKI_ROUTES),
      },
    ],
  },
  {
    path: 'settings',
    canActivate: [authGuard],
    loadChildren: () =>
      import('./features/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
  },
  {
    path: 'premium',
    canActivate: [authGuard],
    loadChildren: () => import('./features/premium/premium.routes').then((m) => m.PREMIUM_ROUTES),
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/auth/verify-email.page').then((m) => m.VerifyEmailPage),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password.page').then((m) => m.ResetPasswordPage),
  },
  { path: '**', redirectTo: 'tabs/plan' },
];
