import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/corner',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
};

describe('loadEnv', () => {
  it('parses CORS origins and Google client IDs lists', () => {
    const env = loadEnv({ ...base, CORS_ORIGINS: 'http://a, http://b', GOOGLE_CLIENT_ID: 'w,i' });
    expect(env.CORS_ORIGINS).toEqual(['http://a', 'http://b']);
    expect(env.GOOGLE_CLIENT_ID).toEqual(['w', 'i']);
  });

  it('rejects short JWT secrets', () => {
    expect(() => loadEnv({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('secure cookies by default; only explicit false disables them', () => {
    expect(loadEnv({ ...base }).COOKIE_SECURE).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'development' }).COOKIE_SECURE).toBe(true);
    expect(loadEnv({ ...base, COOKIE_SECURE: 'false' }).COOKIE_SECURE).toBe(false);
  });

  it('parses trusted proxy hops', () => {
    expect(loadEnv({ ...base }).TRUST_PROXY_HOPS).toBe(0);
    expect(loadEnv({ ...base, TRUST_PROXY_HOPS: '1' }).TRUST_PROXY_HOPS).toBe(1);
    expect(() => loadEnv({ ...base, TRUST_PROXY_HOPS: '-1' })).toThrow();
  });

  it('STATIC_DIR is optional (empty = API only)', () => {
    expect(loadEnv({ ...base }).STATIC_DIR).toBe('');
    expect(loadEnv({ ...base, STATIC_DIR: '/srv/app' }).STATIC_DIR).toBe('/srv/app');
  });

  describe('in production', () => {
    const prod = {
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://corner.example.com',
      CORS_ORIGINS: 'https://corner.example.com',
      SMTP_HOST: 'smtp.example.com',
      SMTP_USER: 'noreply@example.com',
      SMTP_PASS: 'smtp-pass',
      SMTP_FROM: 'Corner <noreply@example.com>',
      STRIPE_SECRET_KEY: 'sk_test_x',
      STRIPE_WEBHOOK_SECRET: 'whsec_x',
      STRIPE_PRICE_ID: 'price_x',
    };

    it('accepts a complete configuration', () => {
      expect(loadEnv(prod).NODE_ENV).toBe('production');
    });

    it('requires SMTP: the console mailer would log reset tokens', () => {
      expect(() => loadEnv({ ...prod, SMTP_HOST: '' })).toThrow(/SMTP_HOST/);
    });

    it('requires SMTP credentials and a real sender (the default would fail SPF/DMARC)', () => {
      expect(() => loadEnv({ ...prod, SMTP_USER: '' })).toThrow(/SMTP_USER/);
      expect(() => loadEnv({ ...prod, SMTP_PASS: '' })).toThrow(/SMTP_PASS/);
      const { SMTP_FROM: _omit, ...withoutFrom } = prod;
      expect(() => loadEnv(withoutFrom)).toThrow(/SMTP_FROM/);
    });

    it('requires Stripe keys: the fake gateway is for development only', () => {
      expect(() => loadEnv({ ...prod, STRIPE_SECRET_KEY: '' })).toThrow(/STRIPE_SECRET_KEY/);
      expect(() => loadEnv({ ...prod, STRIPE_WEBHOOK_SECRET: '' })).toThrow(
        /STRIPE_WEBHOOK_SECRET/,
      );
      expect(() => loadEnv({ ...prod, STRIPE_PRICE_ID: '' })).toThrow(/STRIPE_PRICE_ID/);
    });

    it('forbids insecure cookies and plain-HTTP app URLs', () => {
      expect(() => loadEnv({ ...prod, COOKIE_SECURE: 'false' })).toThrow(/COOKIE_SECURE/);
      expect(() => loadEnv({ ...prod, APP_URL: 'http://corner.example.com' })).toThrow(/APP_URL/);
    });
  });
});
