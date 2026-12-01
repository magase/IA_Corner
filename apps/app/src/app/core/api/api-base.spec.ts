import { describe, expect, it } from 'vitest';
import { resolveApiBase } from './api-base';

describe('resolveApiBase', () => {
  it('uses the relative path on the web (same origin as the app)', () => {
    expect(resolveApiBase(false, 'https://corner.example.com')).toBe('/api/v1');
    expect(resolveApiBase(false, '')).toBe('/api/v1');
  });

  it('uses the configured HTTPS origin in native apps', () => {
    expect(resolveApiBase(true, 'https://corner.example.com')).toBe(
      'https://corner.example.com/api/v1',
    );
    expect(resolveApiBase(true, ' https://corner.example.com/ ')).toBe(
      'https://corner.example.com/api/v1',
    );
  });

  it('falls back to the relative path in native apps without an origin (live reload)', () => {
    expect(resolveApiBase(true, '')).toBe('/api/v1');
  });

  it('refuses a plain-HTTP origin in native apps', () => {
    expect(() => resolveApiBase(true, 'http://corner.example.com')).toThrow(/https/);
  });
});
