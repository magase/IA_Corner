import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { resolveApiBase } from './api-base';

export const API_BASE = resolveApiBase(Capacitor.isNativePlatform(), environment.nativeApiOrigin);

type Query = Record<string, string | number | boolean | readonly string[] | null | undefined>;

/** Cliente HTTP base: promesas tipadas sobre HttpClient. Los errores llegan como ApiError (interceptor). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, query: Query = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(API_BASE + path, { params: toParams(query) }));
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(API_BASE + path, body ?? null));
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(API_BASE + path, body ?? null));
  }

  delete<T>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.delete<T>(API_BASE + path, body === undefined ? {} : { body }));
  }
}

export function toParams(query: Query): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === null || v === undefined || v === '') continue;
    if (Array.isArray(v)) {
      if (v.length) params = params.set(k, v.join(','));
    } else {
      params = params.set(k, String(v));
    }
  }
  return params;
}
