import type { PaymentGateway, SubscriptionRepository } from './ports.js';

export class CreatePortalSession {
  constructor(
    private readonly payments: PaymentGateway,
    private readonly subscriptions: SubscriptionRepository,
    private readonly appUrl: string,
  ) {}

  async execute(userId: string): Promise<{ url: string }> {
    const sub = await this.subscriptions.findByUserId(userId);
    if (!sub?.externalCustomerId) {
      throw new NoSubscriptionError();
    }

    return this.payments.createPortalSession({
      customerId: sub.externalCustomerId,
      returnUrl: `${this.appUrl}/premium`,
    });
  }
}

export class NoSubscriptionError extends Error {
  readonly code = 'NO_SUBSCRIPTION';
  constructor() {
    super('No active subscription found for billing portal');
  }
}
