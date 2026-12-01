import { describe, it, expect, beforeEach } from 'vitest';
import { FakePaymentGateway } from '../infrastructure/fake-payment-gateway.js';
import { CreateCheckoutSession, AlreadyPremiumError } from './create-checkout-session.js';
import { CreatePortalSession, NoSubscriptionError } from './create-portal-session.js';
import { HandleSubscriptionWebhook } from './handle-subscription-webhook.js';
import { InvalidWebhookSignatureError, type SubscriptionRecord } from './ports.js';
import { FixedClock, InMemorySubscriptions } from '../../../../test/fakes/index.js';

const activeSub = (over: Partial<SubscriptionRecord> = {}): SubscriptionRecord => ({
  id: 'sub-1',
  userId: 'user-1',
  tier: 'PREMIUM',
  status: 'ACTIVE',
  provider: 'STRIPE',
  externalId: 'sub_stripe',
  externalCustomerId: 'cus_stripe',
  currentPeriodEnd: new Date('2027-01-25'),
  ...over,
});

describe('CreateCheckoutSession', () => {
  let payments: FakePaymentGateway;
  let subs: InMemorySubscriptions;
  let useCase: CreateCheckoutSession;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubscriptions();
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

  it('throws AlreadyPremiumError when user is already premium', async () => {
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
  let subs: InMemorySubscriptions;
  let useCase: CreatePortalSession;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubscriptions();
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
  let subs: InMemorySubscriptions;
  let useCase: HandleSubscriptionWebhook;

  beforeEach(() => {
    payments = new FakePaymentGateway();
    subs = new InMemorySubscriptions();
    useCase = new HandleSubscriptionWebhook(payments, subs, new FixedClock());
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

  it('keeps premium ACTIVE until period end when cancelAtPeriodEnd is true', async () => {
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
    const sub = subs.records.get('sub-1')!;
    expect(sub.status).toBe('ACTIVE');
    expect(sub.currentPeriodEnd).toEqual(new Date('2027-01-25'));
  });

  it('marks CANCELED when Stripe reports the subscription as canceled', async () => {
    subs.records.set('sub-1', activeSub());
    payments.nextEvent = {
      type: 'subscription_updated',
      subscriptionId: 'sub_stripe',
      status: 'canceled',
      cancelAtPeriodEnd: false,
    };
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('CANCELED');
  });

  it('keeps the stored period end when the event does not include one', async () => {
    subs.records.set('sub-1', activeSub({ status: 'PAST_DUE' }));
    payments.nextEvent = { type: 'invoice_paid', subscriptionId: 'sub_stripe' };
    await useCase.execute(Buffer.from(''), 'sig');
    const sub = subs.records.get('sub-1')!;
    expect(sub.status).toBe('ACTIVE');
    expect(sub.currentPeriodEnd).toEqual(new Date('2027-01-25'));
  });

  it('processes a redelivered event only once', async () => {
    subs.records.set('sub-1', activeSub());
    payments.nextEventId = 'evt_1';
    payments.nextEvent = { type: 'subscription_deleted', subscriptionId: 'sub_stripe' };
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('EXPIRED');

    // Alguien reactiva la suscripción y Stripe reenvía el evento antiguo con el mismo id.
    subs.records.get('sub-1')!.status = 'ACTIVE';
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('ACTIVE');
  });

  it('ignores events older than the last one applied', async () => {
    subs.records.set('sub-1', activeSub());
    payments.nextOccurredAt = new Date('2027-01-10T00:00:00Z');
    payments.nextEvent = { type: 'invoice_paid', subscriptionId: 'sub_stripe' };
    await useCase.execute(Buffer.from(''), 'sig');

    payments.nextOccurredAt = new Date('2027-01-09T00:00:00Z');
    payments.nextEvent = {
      type: 'subscription_updated',
      subscriptionId: 'sub_stripe',
      status: 'past_due',
      cancelAtPeriodEnd: false,
    };
    await useCase.execute(Buffer.from(''), 'sig');
    expect(subs.records.get('sub-1')!.status).toBe('ACTIVE');
  });

  it('rejects invalid signatures without touching data', async () => {
    payments.nextEvent = { type: 'subscription_deleted', subscriptionId: 'sub_stripe' };
    subs.records.set('sub-1', activeSub());
    await expect(useCase.execute(Buffer.from(''), 'forged')).rejects.toBeInstanceOf(
      InvalidWebhookSignatureError,
    );
    expect(subs.records.get('sub-1')!.status).toBe('ACTIVE');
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
