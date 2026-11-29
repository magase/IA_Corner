import { provideHttpClient, withInterceptors, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { PaywallService } from '../paywall/paywall.service';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const user = {
  id: 'u1',
  email: 'a@b.co',
  displayName: 'A',
  locale: 'es' as const,
  birthDate: '1990-01-01',
  hasHealthConsent: false,
  createdAt: '2026-01-01T00:00:00Z',
};

describe('AuthService + authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });
  afterEach(() => ctrl.verify());

  async function login() {
    const p = auth.login('a@b.co', 'pw');
    const req = ctrl.expectOne('/api/v1/auth/login');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ accessToken: 't1', expiresIn: 900, user });
    await p;
  }

  it('keeps the access token in memory only', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    await login();
    expect(auth.accessToken()).toBe('t1');
    expect(auth.user()?.email).toBe('a@b.co');
    expect(setItem).not.toHaveBeenCalledWith(expect.anything(), expect.stringContaining('t1'));
  });

  it('adds the bearer token to API calls but not to other hosts', async () => {
    await login();
    void firstValueFrom(http.get('/api/v1/me'));
    expect(ctrl.expectOne('/api/v1/me').request.headers.get('Authorization')).toBe('Bearer t1');
    void firstValueFrom(http.get('https://example.com/x'));
    expect(ctrl.expectOne('https://example.com/x').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('on 401 refreshes once (with CSRF header) and retries', async () => {
    await login();
    const p = firstValueFrom(http.get('/api/v1/me'));
    ctrl.expectOne('/api/v1/me').flush({ error: 'UNAUTHORIZED' }, { status: 401, statusText: 'x' });
    await Promise.resolve();
    const refresh = ctrl.expectOne('/api/v1/auth/refresh');
    expect(refresh.request.headers.get('X-Corner-Client')).toBe('1');
    refresh.flush({ accessToken: 't2', expiresIn: 900, user });
    await vi.waitFor(() => ctrl.expectOne('/api/v1/me').flush({ ok: true }));
    expect(await p).toEqual({ ok: true });
    expect(auth.accessToken()).toBe('t2');
  });

  it('concurrent refreshes share one request', async () => {
    const a = auth.refresh();
    const b = auth.refresh();
    ctrl.expectOne('/api/v1/auth/refresh').flush({ accessToken: 't3', expiresIn: 900, user });
    expect(await a).toBe(true);
    expect(await b).toBe(true);
  });

  it('when refresh fails, clears the session and goes to login', async () => {
    await login();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const p = firstValueFrom(http.get('/api/v1/me'));
    ctrl.expectOne('/api/v1/me').flush({}, { status: 401, statusText: 'x' });
    await Promise.resolve();
    ctrl.expectOne('/api/v1/auth/refresh').flush({}, { status: 401, statusText: 'x' });
    await expect(p).rejects.toBeInstanceOf(ApiError);
    expect(auth.isAuthenticated()).toBe(false);
    expect(nav).toHaveBeenCalledWith('/auth/login');
  });

  it('402 opens the paywall with the reason and errors become ApiError', async () => {
    await login();
    const paywall = TestBed.inject(PaywallService);
    const p = firstValueFrom(http.post('/api/v1/me/workouts', {}));
    ctrl
      .expectOne('/api/v1/me/workouts')
      .flush(
        { error: 'PREMIUM_REQUIRED', reason: 'WORKOUT_LOG_LIMIT', details: { limit: 10 } },
        { status: 402, statusText: 'x' },
      );
    const err = await p.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).i18nKey).toBe('errors.WORKOUT_LOG_LIMIT');
    expect(paywall.isOpen()).toBe(true);
    expect(paywall.reason()).toBe('WORKOUT_LOG_LIMIT');
  });

  it('login errors surface as ApiError with reason', async () => {
    const p = auth.login('a@b.co', 'bad');
    ctrl
      .expectOne('/api/v1/auth/login')
      .flush(
        { error: 'UNAUTHORIZED', reason: 'INVALID_CREDENTIALS' },
        { status: 401, statusText: 'x' },
      );
    await expect(p).rejects.toMatchObject({ reason: 'INVALID_CREDENTIALS', status: 401 });
  });
});
