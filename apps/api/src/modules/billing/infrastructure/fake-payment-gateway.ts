import type {
  CheckoutParams,
  PaymentGateway,
  PortalParams,
  SubscriptionEvent,
} from '../application/ports.js';

export class FakePaymentGateway implements PaymentGateway {
  readonly checkouts: CheckoutParams[] = [];
  readonly portals: PortalParams[] = [];
  nextEvent: SubscriptionEvent = { type: 'ignored' };

  async createCheckoutSession(params: CheckoutParams): Promise<{ url: string }> {
    this.checkouts.push(params);
    return { url: `https://fake-checkout.test/session?user=${params.userId}` };
  }

  async createPortalSession(params: PortalParams): Promise<{ url: string }> {
    this.portals.push(params);
    return { url: `https://fake-portal.test/session?customer=${params.customerId}` };
  }

  parseWebhookEvent(_payload: Buffer, _signature: string): SubscriptionEvent {
    return this.nextEvent;
  }
}
