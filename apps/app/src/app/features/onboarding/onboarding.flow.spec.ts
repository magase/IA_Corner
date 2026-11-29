import { TestBed } from '@angular/core/testing';
import type { AthleteProfileDto } from '@corner/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { AccountApi, PlansApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';
import { OnboardingFlow } from './onboarding.flow';

describe('OnboardingFlow', () => {
  const account = {
    setHealthConsent: vi.fn(),
    getProfile: vi.fn(),
    saveProfile: vi.fn(),
  };
  const plans = { generateTraining: vi.fn() };
  const auth = { patchUser: vi.fn() };
  const me = { clear: vi.fn() };
  let flow: OnboardingFlow;
  const dto = { sex: 'MALE' } as AthleteProfileDto;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountApi, useValue: account },
        { provide: PlansApi, useValue: plans },
        { provide: AuthService, useValue: auth },
        { provide: MeStore, useValue: me },
      ],
    });
    flow = TestBed.inject(OnboardingFlow);
  });

  it('records consent and updates the session user', async () => {
    account.setHealthConsent.mockResolvedValue(undefined);
    await flow.acceptHealthConsent();
    expect(account.setHealthConsent).toHaveBeenCalledWith(true);
    expect(auth.patchUser).toHaveBeenCalledWith({ hasHealthConsent: true });
    expect(me.clear).toHaveBeenCalled();
  });

  it('does not patch the user if consent fails', async () => {
    account.setHealthConsent.mockRejectedValue(new Error('x'));
    await expect(flow.acceptHealthConsent()).rejects.toThrow();
    expect(auth.patchUser).not.toHaveBeenCalled();
  });

  it('treats PROFILE_NOT_FOUND as a new profile', async () => {
    account.getProfile.mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'PROFILE_NOT_FOUND', null, 'x'),
    );
    expect(await flow.loadProfile()).toBeNull();
    const consent = new ApiError(403, 'FORBIDDEN', 'HEALTH_CONSENT_REQUIRED', null, 'x');
    account.getProfile.mockRejectedValue(consent);
    await expect(flow.loadProfile()).rejects.toBe(consent);
  });

  it('saves and generates the first plan', async () => {
    account.saveProfile.mockResolvedValue(dto);
    plans.generateTraining.mockResolvedValue({});
    expect(await flow.save(dto, true)).toEqual({ planError: null });
    expect(account.saveProfile).toHaveBeenCalledWith(dto);
    expect(plans.generateTraining).toHaveBeenCalledWith();
  });

  it('reports plan errors without failing the save', async () => {
    account.saveProfile.mockResolvedValue(dto);
    const err = new ApiError(422, 'VALIDATION', 'EMPTY_CATALOG', null, 'x');
    plans.generateTraining.mockRejectedValue(err);
    expect((await flow.save(dto, true)).planError).toBe(err);
  });

  it('skips generation when editing without regenerating, and propagates save errors', async () => {
    account.saveProfile.mockResolvedValue(dto);
    await flow.save(dto, false);
    expect(plans.generateTraining).not.toHaveBeenCalled();
    account.saveProfile.mockRejectedValue(new Error('boom'));
    await expect(flow.save(dto, true)).rejects.toThrow('boom');
  });
});
