import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { PublicUserDto } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { GoogleAuthFlow, GoogleSignupStore } from './google-signup.store';
import { PostAuthNavigator } from './post-auth';

const user = { id: 'u1', hasHealthConsent: false } as PublicUserDto;

describe('GoogleAuthFlow', () => {
  let auth: { loginWithGoogle: ReturnType<typeof vi.fn> };
  let post: { go: ReturnType<typeof vi.fn> };
  let flow: GoogleAuthFlow;
  let store: GoogleSignupStore;
  let router: Router;

  beforeEach(() => {
    auth = { loginWithGoogle: vi.fn() };
    post = { go: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: PostAuthNavigator, useValue: post },
        { provide: LanguageService, useValue: { current: () => 'en' } },
      ],
    });
    flow = TestBed.inject(GoogleAuthFlow);
    store = TestBed.inject(GoogleSignupStore);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('logs in and navigates', async () => {
    auth.loginWithGoogle.mockResolvedValue(user);
    expect(await flow.signIn('tok', '/tabs/wiki')).toBeNull();
    expect(auth.loginWithGoogle).toHaveBeenCalledWith({ idToken: 'tok', locale: 'en' });
    expect(post.go).toHaveBeenCalledWith(user, '/tabs/wiki');
  });

  it('keeps the token in memory and asks for missing data', async () => {
    auth.loginWithGoogle.mockRejectedValue(
      new ApiError(
        422,
        'VALIDATION',
        'SIGNUP_DATA_REQUIRED',
        {
          email: 'g@x.com',
          suggestedName: 'Gema',
        },
        'x',
      ),
    );
    expect(await flow.signIn('tok', null)).toBeNull();
    expect(store.pending()).toEqual({
      idToken: 'tok',
      email: 'g@x.com',
      suggestedName: 'Gema',
      redirect: null,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/auth/google-complete']);

    auth.loginWithGoogle.mockResolvedValue(user);
    expect(await flow.complete({ displayName: ' Gema ', birthDate: '1990-05-05' })).toBeNull();
    expect(auth.loginWithGoogle).toHaveBeenLastCalledWith({
      idToken: 'tok',
      displayName: 'Gema',
      birthDate: '1990-05-05',
      acceptTerms: true,
      locale: 'en',
    });
    expect(store.pending()).toBeNull();
  });

  it('returns other errors to the page', async () => {
    const err = new ApiError(401, 'UNAUTHORIZED', 'INVALID_GOOGLE_TOKEN', null, 'x');
    auth.loginWithGoogle.mockRejectedValue(err);
    expect(await flow.signIn('tok', null)).toBe(err);
    expect(store.pending()).toBeNull();
  });

  it('fails completion without a pending token', async () => {
    const err = await flow.complete({ displayName: 'A', birthDate: '1990-01-01' });
    expect(err?.reason).toBe('INVALID_GOOGLE_TOKEN');
  });
});
