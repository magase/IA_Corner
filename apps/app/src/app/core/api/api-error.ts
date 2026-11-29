import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorBody } from '@corner/shared';

/** Error de la API normalizado: `reason` indica el motivo concreto (traducible). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly reason: string | null,
    readonly details: unknown,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Clave i18n para mostrar el error: errors.<REASON> o errors.<CODE>. */
  get i18nKey(): string {
    return `errors.${this.reason ?? this.code}`;
  }

  static from(err: unknown): ApiError {
    if (err instanceof ApiError) return err;
    if (err instanceof HttpErrorResponse) {
      const body = (err.error ?? {}) as Partial<ApiErrorBody>;
      return new ApiError(
        err.status,
        body.error ?? (err.status === 0 ? 'NETWORK_ERROR' : 'HTTP_ERROR'),
        body.reason ?? null,
        body.details ?? null,
        body.message ?? err.message,
      );
    }
    return new ApiError(0, 'UNKNOWN_ERROR', null, null, String(err));
  }
}
