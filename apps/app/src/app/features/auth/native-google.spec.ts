import { describe, expect, it, vi } from 'vitest';
import { NativeGoogleSignIn, type NativeGooglePlugin } from './native-google';

function fakePlugin(result: { provider: string; result: unknown } = onlineResult('id-token')) {
  return {
    initialize: vi.fn<NativeGooglePlugin['initialize']>(async () => undefined),
    login: vi.fn<NativeGooglePlugin['login']>(async () => result),
  };
}

function onlineResult(idToken: string | null): { provider: string; result: unknown } {
  return { provider: 'google', result: { responseType: 'online', idToken } };
}

const make = (
  platform: string,
  plugin: NativeGooglePlugin,
  ids: { web?: string; ios?: string } = { web: 'web-id', ios: 'ios-id' },
) =>
  new NativeGoogleSignIn({
    platform,
    webClientId: ids.web ?? '',
    iosClientId: ids.ios ?? '',
    loadPlugin: async () => plugin,
  });

describe('NativeGoogleSignIn', () => {
  it('is disabled on the web (Google Identity Services handles it)', () => {
    expect(make('web', fakePlugin()).enabled).toBe(false);
  });

  it('needs the web client ID on Android and the iOS client ID on iOS', () => {
    expect(make('android', fakePlugin()).enabled).toBe(true);
    expect(make('android', fakePlugin(), { ios: 'ios-id' }).enabled).toBe(false);
    expect(make('ios', fakePlugin()).enabled).toBe(true);
    expect(make('ios', fakePlugin(), { web: 'web-id' }).enabled).toBe(false);
  });

  it('initializes once per platform and returns the ID token', async () => {
    const plugin = fakePlugin();
    const android = make('android', plugin);
    expect(await android.signIn()).toBe('id-token');
    expect(await android.signIn()).toBe('id-token');
    expect(plugin.initialize).toHaveBeenCalledTimes(1);
    expect(plugin.initialize).toHaveBeenCalledWith({
      google: { webClientId: 'web-id', mode: 'online' },
    });
    expect(plugin.login).toHaveBeenCalledWith({
      provider: 'google',
      options: { scopes: ['email', 'profile'] },
    });

    const iosPlugin = fakePlugin();
    await make('ios', iosPlugin).signIn();
    expect(iosPlugin.initialize).toHaveBeenCalledWith({
      google: { iOSClientId: 'ios-id', mode: 'online' },
    });
  });

  it('returns null when the user cancels', async () => {
    const plugin = fakePlugin();
    plugin.login.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'USER_CANCELLED' }));
    expect(await make('android', plugin).signIn()).toBeNull();
  });

  it('fails when Google returns no ID token', async () => {
    await expect(make('android', fakePlugin(onlineResult(null))).signIn()).rejects.toThrow();
    await expect(
      make(
        'android',
        fakePlugin({ provider: 'google', result: { responseType: 'offline' } }),
      ).signIn(),
    ).rejects.toThrow();
  });

  it('retries initialization after a failure', async () => {
    const plugin = fakePlugin();
    plugin.initialize.mockRejectedValueOnce(new Error('boom'));
    const g = make('android', plugin);
    await expect(g.signIn()).rejects.toThrow('boom');
    expect(await g.signIn()).toBe('id-token');
  });

  it('refuses to sign in when disabled', async () => {
    await expect(make('web', fakePlugin()).signIn()).rejects.toThrow();
  });
});
