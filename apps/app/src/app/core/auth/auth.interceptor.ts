import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ApiError } from '../api/api-error';
import { API_BASE } from '../api/api.service';
import { PaywallService } from '../paywall/paywall.service';
import { AuthService } from './auth.service';

/**
 * - Añade el Bearer a las llamadas a la API.
 * - Ante un 401, renueva la sesión una vez y reintenta; si falla, va al login.
 * - Ante un 402 (premium), abre el paywall.
 * - Convierte cualquier error en ApiError.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE)) return next(req);
  const auth = inject(AuthService);
  const router = inject(Router);
  const paywall = inject(PaywallService);

  const withToken = () => {
    const token = auth.accessToken();
    return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  };

  return next(withToken()).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && auth.accessToken() !== null) {
        return from(auth.refresh()).pipe(
          switchMap((ok) => {
            if (!ok) {
              void router.navigateByUrl('/auth/login');
              return throwError(() => ApiError.from(err));
            }
            return next(withToken());
          }),
          catchError((e: unknown) => throwError(() => ApiError.from(e))),
        );
      }
      const apiError = ApiError.from(err);
      if (apiError.status === 402) paywall.open(apiError.reason);
      return throwError(() => apiError);
    }),
  );
};
