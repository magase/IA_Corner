import { describe, expect, it } from 'vitest';
import type { PublicUserDto } from '@corner/shared';
import { postAuthTarget, safeRedirect } from './post-auth';

const user = (hasHealthConsent: boolean): PublicUserDto => ({
  id: 'u1',
  email: 'a@b.co',
  displayName: 'A',
  locale: 'es',
  birthDate: '1990-01-01',
  hasHealthConsent,
  createdAt: '2026-01-01T00:00:00Z',
});

describe('post-auth navigation', () => {
  it('rejects external or auth redirects', () => {
    expect(safeRedirect('/tabs/wiki')).toBe('/tabs/wiki');
    expect(safeRedirect('//evil.com')).toBeNull();
    expect(safeRedirect('https://evil.com')).toBeNull();
    expect(safeRedirect('/\\evil.com')).toBeNull();
    expect(safeRedirect('/auth/login')).toBeNull();
    expect(safeRedirect(null)).toBeNull();
  });

  it('goes to onboarding without consent, else to the plan', () => {
    expect(postAuthTarget(user(false), null)).toBe('/onboarding');
    expect(postAuthTarget(user(true), undefined)).toBe('/tabs/plan');
    expect(postAuthTarget(user(true), '/tabs/wiki')).toBe('/tabs/wiki');
  });
});
