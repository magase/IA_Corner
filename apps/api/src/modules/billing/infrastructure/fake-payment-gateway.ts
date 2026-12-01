import {
  InvalidWebhookSignatureError,
  type CheckoutParams,
  type PaymentGateway,
  type PortalParams,
  type SubscriptionEvent,
  type WebhookEnvelope,
} from '../application/ports.js';

export class FakePaymentGateway implements PaymentGateway {
  readonly checkouts: CheckoutParams[] = [];
  readonly portals: PortalParams[] = [];
  nextEvent: SubscriptionEvent = { type: 'ignored' };
  /** Si se fija, el siguiente evento usa este id (para simular reenvíos). */
  nextEventId: string | null = null;
  nextOccurredAt: Date | null = null;
  /** Firma que se acepta; cualquier otra se rechaza como lo haría Stripe. */
  validSignature = 'sig';
  private n = 0;

  async createCheckoutSession(params: CheckoutParams): Promise<{ url: string }> {
    this.checkouts.push(params);
    return { url: `https://fake-checkout.test/session?user=${params.userId}` };
  }

  async createPortalSession(params: PortalParams): Promise<{ url: string }> {
    this.portals.push(params);
    return { url: `https://fake-portal.test/session?customer=${params.customerId}` };
  }

  async parseWebhookEvent(_payload: Buffer, signature: string): Promise<WebhookEnvelope> {
    if (signature !== this.validSignature) throw new InvalidWebhookSignatureError();
    return {
      eventId: this.nextEventId ?? `evt_fake_${++this.n}`,
      occurredAt: this.nextOccurredAt ?? new Date(),
      event: this.nextEvent,
    };
  }
}
