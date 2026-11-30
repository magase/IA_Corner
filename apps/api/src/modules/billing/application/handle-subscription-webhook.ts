import type { PaymentGateway, SubscriptionRepository, SubscriptionEvent } from './ports.js';

export class HandleSubscriptionWebhook {
  constructor(
    private readonly payments: PaymentGateway,
    private readonly subscriptions: SubscriptionRepository,
    private readonly logger?: { error: (msg: string, err?: unknown) => void },
  ) {}

  async execute(payload: Buffer, signature: string): Promise<void> {
    const event = this.payments.parseWebhookEvent(payload, signature);
    await this.processEvent(event);
  }

  private async processEvent(event: SubscriptionEvent): Promise<void> {
    switch (event.type) {
      case 'checkout_completed':
        await this.subscriptions.upsertFromCheckout(event.userId, {
          tier: 'PREMIUM',
          status: 'ACTIVE',
          provider: 'STRIPE',
          externalId: event.subscriptionId,
          externalCustomerId: event.customerId,
          currentPeriodEnd: event.currentPeriodEnd,
        });
        break;

      case 'subscription_updated': {
        const status = this.mapStatus(event.status, event.cancelAtPeriodEnd);
        await this.subscriptions.updateStatus(event.subscriptionId, {
          status,
          currentPeriodEnd: event.currentPeriodEnd,
        });
        break;
      }

      case 'subscription_deleted':
        await this.subscriptions.updateStatus(event.subscriptionId, { status: 'EXPIRED' });
        break;

      case 'invoice_paid':
        await this.subscriptions.updateStatus(event.subscriptionId, {
          status: 'ACTIVE',
          currentPeriodEnd: event.currentPeriodEnd,
        });
        break;

      case 'ignored':
        break;
    }
  }

  private mapStatus(
    stripeStatus: 'active' | 'past_due' | 'canceled' | 'unpaid',
    cancelAtPeriodEnd: boolean,
  ): 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED' {
    if (cancelAtPeriodEnd) return 'CANCELED';
    switch (stripeStatus) {
      case 'active':
        return 'ACTIVE';
      case 'past_due':
        return 'PAST_DUE';
      case 'canceled':
        return 'CANCELED';
      case 'unpaid':
        return 'EXPIRED';
    }
  }
}
