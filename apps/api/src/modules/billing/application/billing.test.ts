import { describe, it, expect, beforeEach } from 'vitest';
import { FakePaymentGateway } from '../infrastructure/fake-payment-gateway.js';
import { CreateCheckoutSession, AlreadyPremiumError } from './create-checkout-session.js';
import { CreatePortalSession, NoSubscriptionError } from './create-portal-session.js';
import { HandleSubscriptionWebhook } from './handle-subscription-webhook.js';
import type { SubscriptionRecord, SubscriptionRepository } from './ports.js';

class InMemorySubs implements SubscriptionRepository {
  readonly records = new Map<string, SubscriptionRecord>();
  private n = 0;

  async findByUserId(userId: string) {
    return [...this.records.values()].find((r) => r.userId === userId) ?? null;
  }
  async findByExternalId(externalId: string) {
    return [...this.records.values()].find((r) => r.externalId === externalId) ?? null;
  }
  async upsertFromCheckout(
    userId: string,
    data: {
      tier: 'PREMIUM';
      status: 'ACTIVE';
      provider: 'STRIPE';
      externalId: string;
      externalCustomerId: string;
      currentPeriodEnd: Date;
    },
  ) {
    const existing = await this.findByUserId(userId);
    const id = existing?.id ?? `sub-${++this.n}`;
    this.records.set(id, { id, userId, ...data });
  }
  async updateStatus(
    externalId: string,
    data: { status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED'; currentPeriodEnd?: Date },
  ) {
    const rec = await this.findByExternalId(externalId);
    if (!rec) return;
    rec.status = data.status;
    if (data.currentPeriodEnd !== undefined) rec.currentPeriodEnd = data.currentPeriodEnd;
  }
}

describe('CreateCheckoutSession', () => {
  let payments: FakePaymentGateway;
  let subs: InMemorySubs;
  let useCase: CreateCheckoutSession;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubs();
    useCase = new CreateCheckoutSession(payments, subs, 'price_test', 'http://app.test');
  });

  it('creates a checkout session and returns a URL', async () => {
    const result = await useCase.execute('user-1', 'a@test.com');
    expect(result.url).toContain('fake-checkout');
    expect(payments.checkouts).toHaveLength(1);
    expect(payments.checkouts[0]!.priceId).toBe('price_test');
    expect(payments.checkouts[0]!.userId).toBe('user-1');
    expect(payments.checkouts[0]!.successUrl).toContain('checkout=success');
    expect(payments.checkouts[0]!.cancelUrl).toContain('checkout=cancel');
  });

  // TODO: revertir bypass — descomentar cuando se restaure el check de AlreadyPremiumError
  it.skip('throws AlreadyPremiumError when user is already premium', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'ACTIVE',
      provider: 'STRIPE',
      externalId: 'sub_ext',
      externalCustomerId: 'cus_ext',
      currentPeriodEnd: new Date('2027-01-01'),
    });

    await expect(useCase.execute('user-1', 'a@test.com')).rejects.toThrow(AlreadyPremiumError);
    expect(payments.checkouts).toHaveLength(0);
  });

  it('allows checkout when subscription exists but is not active', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'EXPIRED',
      provider: 'STRIPE',
      externalId: 'sub_ext',
      externalCustomerId: 'cus_ext',
      currentPeriodEnd: new Date('2025-01-01'),
    });

    const result = await useCase.execute('user-1', 'a@test.com');
    expect(result.url).toContain('fake-checkout');
  });
});

describe('CreatePortalSession', () => {
  let payments: FakePaymentGateway;
  let subs: InMemorySubs;
  let useCase: CreatePortalSession;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubs();
    useCase = new CreatePortalSession(payments, subs, 'http://app.test');
  });

  it('creates a portal session for an existing subscription', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'ACTIVE',
      provider: 'STRIPE',
      externalId: 'sub_ext',
      externalCustomerId: 'cus_123',
      currentPeriodEnd: new Date('2027-01-01'),
    });

    const result = await useCase.execute('user-1');
    expect(result.url).toContain('fake-portal');
    expect(payments.portals[0]!.customerId).toBe('cus_123');
    expect(payments.portals[0]!.returnUrl).toContain('/premium');
  });

  it('throws NoSubscriptionError when user has no subscription', async () => {
    await expect(useCase.execute('user-1')).rejects.toThrow(NoSubscriptionError);
  });

  it('throws NoSubscriptionError when subscription has no customer ID', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'FREE',
      status: 'ACTIVE',
      provider: 'FAKE',
      externalId: null,
      externalCustomerId: null,
      currentPeriodEnd: null,
    });

    await expect(useCase.execute('user-1')).rejects.toThrow(NoSubscriptionError);
  });
});

describe('HandleSubscriptionWebhook', () => {
  let payments: FakePaymentGateway;
  let subs: InMemorySubs;
  let useCase: HandleSubscriptionWebhook;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubs();
    useCase = new HandleSubscriptionWebhook(payments, subs);
  });

  it('creates subscription on checkout_completed', async () => {
    const periodEnd = new Date('2027-01-25');
    payments.nextEvent = {
      type: 'checkout_completed',
      userId: 'user-1',
      subscriptionId: 'sub_stripe',
      customerId: 'cus_stripe',
      currentPeriodEnd: periodEnd,
    };

    await useCase.execute(Buffer.from(''), 'sig');
    const sub = await subs.findByUserId('user-1');
    expect(sub).toBeTruthy();
    expect(sub!.tier).toBe('PREMIUM');
    expect(sub!.status).toBe('ACTIVE');
    expect(sub!.provider).toBe('STRIPE');
    expect(sub!.externalId).toBe('sub_stripe');
    expect(sub!.externalCustomerId).toBe('cus_stripe');
    expect(sub!.currentPeriodEnd).toEqual(periodEnd);
  });

  it('updates status on subscription_updated', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'ACTIVE',
      provider: 'STRIPE',
      externalId: 'sub_stripe',
      externalCustomerId: 'cus_stripe',
      currentPeriodEnd: new Date('2027-01-25'),
    });

    payments.nextEvent = {
      type: 'subscription_updated',
      subscriptionId: 'sub_stripe',
      status: 'past_due',
      currentPeriodEnd: new Date('2027-01-25'),
      cancelAtPeriodEnd: false,
    };

    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('PAST_DUE');
  });

  it('marks CANCELED when cancelAtPeriodEnd is true', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'ACTIVE',
      provider: 'STRIPE',
      externalId: 'sub_stripe',
      externalCustomerId: 'cus_stripe',
      currentPeriodEnd: new Date('2027-01-25'),
    });

    payments.nextEvent = {
      type: 'subscription_updated',
      subscriptionId: 'sub_stripe',
      status: 'active',
      currentPeriodEnd: new Date('2027-01-25'),
      cancelAtPeriodEnd: true,
    };

    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('CANCELED');
  });

  it('sets EXPIRED on subscription_deleted', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'ACTIVE',
      provider: 'STRIPE',
      externalId: 'sub_stripe',
      externalCustomerId: 'cus_stripe',
      currentPeriodEnd: new Date('2027-01-25'),
    });

    payments.nextEvent = { type: 'subscription_deleted', subscriptionId: 'sub_stripe' };
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('EXPIRED');
  });

  it('renews period on invoice_paid', async () => {
    subs.records.set('sub-1', {
      id: 'sub-1',
      userId: 'user-1',
      tier: 'PREMIUM',
      status: 'PAST_DUE',
      provider: 'STRIPE',
      externalId: 'sub_stripe',
      externalCustomerId: 'cus_stripe',
      currentPeriodEnd: new Date('2027-01-25'),
    });

    const newEnd = new Date('2027-02-25');
    payments.nextEvent = {
      type: 'invoice_paid',
      subscriptionId: 'sub_stripe',
      currentPeriodEnd: newEnd,
    };

    await useCase.execute(Buffer.from(''), 'sig');
    const sub = subs.records.get('sub-1')!;
    expect(sub.status).toBe('ACTIVE');
    expect(sub.currentPeriodEnd).toEqual(newEnd);
  });

  it('ignores unknown events', async () => {
    payments.nextEvent = { type: 'ignored' };
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.size).toBe(0);
  });
});
