import type { Clock } from '../../../shared/application/ports.js';
import type {
  PaymentGateway,
  ProviderSubscriptionStatus,
  SubscriptionEvent,
  SubscriptionRepository,
} from './ports.js';

type LocalStatus = 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';

export class HandleSubscriptionWebhook {
  constructor(
    private readonly payments: PaymentGateway,
    private readonly subscriptions: SubscriptionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(payload: Buffer, signature: string): Promise<void> {
    const { eventId, occurredAt, event } = await this.payments.parseWebhookEvent(
      payload,
      signature,
    );
    // Stripe reenvía eventos (reintentos, entregas duplicadas): procesarlos una sola vez.
    if (await this.subscriptions.hasProcessedEvent(eventId)) return;
    await this.processEvent(event, occurredAt);
    // Se registra después de aplicar: si algo falla, Stripe reintenta y se vuelve a procesar.
    await this.subscriptions.recordProcessedEvent(eventId, this.clock.now());
  }

  private async processEvent(event: SubscriptionEvent, at: Date): Promise<void> {
    switch (event.type) {
      case 'checkout_completed':
        await this.subscriptions.upsertFromCheckout(
          event.userId,
          {
            tier: 'PREMIUM',
            status: 'ACTIVE',
            provider: 'STRIPE',
            externalId: event.subscriptionId,
            externalCustomerId: event.customerId,
            currentPeriodEnd: event.currentPeriodEnd,
          },
          at,
        );
        break;

      case 'subscription_updated':
        await this.subscriptions.updateStatus(
          event.subscriptionId,
          {
            status: mapStatus(event.status),
            ...(event.currentPeriodEnd ? { currentPeriodEnd: event.currentPeriodEnd } : {}),
          },
          at,
        );
        break;

      case 'subscription_deleted':
        await this.subscriptions.updateStatus(event.subscriptionId, { status: 'EXPIRED' }, at);
        break;

      case 'invoice_paid':
        await this.subscriptions.updateStatus(
          event.subscriptionId,
          {
            status: 'ACTIVE',
            ...(event.currentPeriodEnd ? { currentPeriodEnd: event.currentPeriodEnd } : {}),
          },
          at,
        );
        break;

      case 'ignored':
        break;
    }
  }
}

/**
 * Una suscripción con `cancel_at_period_end` sigue `active` en Stripe hasta el final del
 * periodo pagado: se mantiene ACTIVE y caduca sola por `currentPeriodEnd`.
 */
function mapStatus(s: ProviderSubscriptionStatus): LocalStatus {
  switch (s) {
    case 'active':
    case 'trialing':
      return 'ACTIVE';
    case 'past_due':
    case 'incomplete':
    case 'paused':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELED';
    case 'unpaid':
    case 'incomplete_expired':
      return 'EXPIRED';
  }
}
