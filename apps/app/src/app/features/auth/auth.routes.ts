import type { Routes } from '@angular/router';

/** /auth (guestGuard aplicado en app.routes). Aceptan `?redirect=/ruta/interna`. */
export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: () => import('./login.page').then((m) => m.LoginPage) },
  {
    path: 'register',
    loadComponent: () => import('./register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'google-complete',
    loadComponent: () => import('./google-complete.page').then((m) => m.GoogleCompletePage),
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
];
