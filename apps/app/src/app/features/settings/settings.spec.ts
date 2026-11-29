import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MeStore } from '../../core/account/me.store';
import { ApiError } from '../../core/api/api-error';
import { AccountApi } from '../../core/api/corner-api';
import { AuthService } from '../../core/auth/auth.service';
import { downloadJson, EXPORT_FILENAME, SettingsService } from './settings.service';

describe('SettingsService', () => {
  let account: Record<string, ReturnType<typeof vi.fn>>;
  let auth: Record<string, ReturnType<typeof vi.fn>>;
  let me: Record<string, ReturnType<typeof vi.fn>>;
  let navigate: ReturnType<typeof vi.fn>;
  let svc: SettingsService;

  beforeEach(() => {
    account = {
      setHealthConsent: vi.fn().mockResolvedValue(undefined),
      exportData: vi.fn().mockResolvedValue({ id: 'u1' }),
      deleteAccount: vi.fn().mockResolvedValue(undefined),
    };
    auth = { patchUser: vi.fn(), clear: vi.fn(), logout: vi.fn().mockResolvedValue(undefined) };
    me = { load: vi.fn().mockResolvedValue({}), clear: vi.fn() };
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        SettingsService,
        { provide: AccountApi, useValue: account },
        { provide: AuthService, useValue: auth },
        { provide: MeStore, useValue: me },
        { provide: Router, useValue: { navigateByUrl: navigate } },
      ],
    });
    svc = TestBed.inject(SettingsService);
  });

  it('withdraws health consent and patches the session user', async () => {
    expect(await svc.withdrawConsent()).toEqual({ ok: true });
    expect(account['setHealthConsent']).toHaveBeenCalledWith(false);
    expect(auth['patchUser']).toHaveBeenCalledWith({ hasHealthConsent: false });
  });

  it('does not patch the user when withdrawing fails', async () => {
    account['setHealthConsent'].mockRejectedValue(new ApiError(500, 'X', null, null, 'x'));
    const res = await svc.withdrawConsent();
    expect(res.ok).toBe(false);
    expect(auth['patchUser']).not.toHaveBeenCalled();
    expect(svc.busy()).toBeNull();
  });

  it('exports data as corner-export.json', async () => {
    const download = vi.fn();
    await svc.exportData(download);
    expect(download).toHaveBeenCalledWith({ id: 'u1' }, EXPORT_FILENAME);
  });

  it('deletes the account with the password and leaves the session', async () => {
    expect(await svc.deleteAccount('secret')).toEqual({ ok: true });
    expect(account['deleteAccount']).toHaveBeenCalledWith({ password: 'secret' });
    expect(auth['clear']).toHaveBeenCalled();
    expect(me['clear']).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/auth/login', { replaceUrl: true });
  });

  it('keeps the session when re-authentication fails', async () => {
    account['deleteAccount'].mockRejectedValue(
      new ApiError(401, 'UNAUTHORIZED', 'REAUTH_FAILED', null, 'x'),
    );
    const res = await svc.deleteAccount('wrong');
    expect(res.ok ? null : res.error.i18nKey).toBe('errors.REAUTH_FAILED');
    expect(auth['clear']).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('logs out even if the network call fails', async () => {
    auth['logout'].mockRejectedValue(new Error('offline'));
    expect(await svc.logout()).toEqual({ ok: true });
    expect(me['clear']).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/auth/login', { replaceUrl: true });
  });
});

describe('downloadJson', () => {
  it('creates a JSON blob link and clicks it', () => {
    const create = vi.fn().mockReturnValue('blob:x');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL: create, revokeObjectURL: revoke });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    downloadJson({ a: 1 }, 'corner-export.json');
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(document.querySelector('a[download]')).toBeNull();
    vi.unstubAllGlobals();
    click.mockRestore();
  });
});
