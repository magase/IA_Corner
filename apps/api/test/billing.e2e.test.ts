import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InMemoryRateLimiter } from '../src/shared/infrastructure/http/rate-limiter.js';
import type { PlanPersonalizer } from '../src/modules/training/application/ports.js';
import { FakePaymentGateway } from './fakes/index.js';
import { startTestApp } from './helpers/build-test-app.js';

const json = { 'Content-Type': 'application/json' };

const passthroughPersonalizer: PlanPersonalizer = {
  personalize: async ({ draft }) => ({ plan: draft, rationale: 'sin cambios' }),
};

describe('Billing y límites de coste (e2e)', () => {
  let app: Awaited<ReturnType<typeof startTestApp>>;
  const payments = new FakePaymentGateway();
  let token = '';
  const call = (method: string, path: string, body?: unknown) =>
    fetch(`${app.base}${path}`, {
      method,
      headers: { ...json, Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  beforeAll(async () => {
    app = await startTestApp({
      payments,
      planPersonalizer: passthroughPersonalizer,
      billingRateLimiter: new InMemoryRateLimiter(2, 60_000),
      aiPlanRateLimiter: new InMemoryRateLimiter(1, 60_000),
    });
    const reg = await fetch(`${app.base}/api/v1/auth/register`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({
        email: 'billing@corner.app',
        password: 'golpe-recto-2026',
        displayName: 'Billing',
        birthDate: '1990-01-01',
        acceptTerms: true,
      }),
    });
    const session = await reg.json();
    token = session.accessToken;
    app.entitlements.plans.set(session.user.id, { tier: 'PREMIUM', addOns: [] });
  });
  afterAll(() => app.close());

  it('exposes checkout under /api/v1 and rate limits it per user', async () => {
    expect((await call('POST', '/billing/checkout')).status).toBe(404);
    expect((await call('POST', '/api/v1/billing/checkout')).status).toBe(200);
    expect((await call('POST', '/api/v1/billing/checkout')).status).toBe(200);
    expect((await call('POST', '/api/v1/billing/checkout')).status).toBe(429);
  });

  it('answers 400 (not 500) to a webhook with an invalid signature', async () => {
    const send = (sig: string) =>
      fetch(`${app.base}/api/v1/webhooks/stripe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Stripe-Signature': sig },
        body: '{}',
      });
    const bad = await send('forged');
    expect(bad.status).toBe(400);
    expect((await bad.json()).reason).toBe('INVALID_WEBHOOK_SIGNATURE');
    expect((await send(payments.validSignature)).status).toBe(200);
  });

  it('limits AI plan generation per user', async () => {
    await call('PUT', '/api/v1/me/consents/health', { accepted: true });
    await call('PUT', '/api/v1/me/profile', {
      sex: 'MALE',
      heightCm: 178,
      weightKg: 75,
      level: 'BEGINNER',
      goal: 'GENERAL_FITNESS',
      activityLevel: 'MODERATE',
      daysPerWeek: 3,
      sessionMinutes: 45,
      sports: [{ code: 'BOXING', level: 'BEGINNER' }],
      equipment: ['JUMP_ROPE'],
    });
    const ai = { mode: 'AI', request: 'más trabajo de piernas', consentToAiProcessing: true };
    // Sin consentimiento explícito para enviar el perfil a la IA no se llama al proveedor.
    const noConsent = await call('POST', '/api/v1/me/plans/training', {
      mode: 'AI',
      request: 'más trabajo de piernas',
    });
    expect(noConsent.status).toBe(400);
    const created = await call('POST', '/api/v1/me/plans/training', ai);
    expect(created.status).toBe(201);
    expect((await created.json()).source).toBe('AI');
    const consentAt = app.trainingPlans.lastParams?.['aiConsentAt'];
    expect(typeof consentAt).toBe('string');
    expect((await call('POST', '/api/v1/me/plans/training', ai)).status).toBe(429);
    // El plan determinista (gratis, sin coste de IA) no cuenta para el límite.
    expect((await call('POST', '/api/v1/me/plans/training', { mode: 'TEMPLATE' })).status).toBe(
      201,
    );
  });
});
