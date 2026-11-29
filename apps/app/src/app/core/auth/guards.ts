import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';

/** Requiere sesión; intenta restaurarla con la cookie antes de redirigir al login. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated() || (await auth.refresh())) return true;
  return router.createUrlTree(['/auth/login'], { queryParams: { redirect: state.url } });
};

/** Solo para invitados (login/registro): si ya hay sesión, a la app. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated() || (await auth.refresh())) return router.createUrlTree(['/tabs/plan']);
  return true;
};
