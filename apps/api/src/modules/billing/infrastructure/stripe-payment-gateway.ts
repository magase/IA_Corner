import Stripe from 'stripe';
import {
  InvalidWebhookSignatureError,
  type CheckoutParams,
  type PaymentGateway,
  type PortalParams,
  type ProviderSubscriptionStatus,
  type SubscriptionEvent,
  type WebhookEnvelope,
} from '../application/ports.js';

export class StripePaymentGateway implements PaymentGateway {
  private readonly stripe: Stripe;

  constructor(
    secretKey: string,
    private readonly webhookSecret: string,
  ) {
    this.stripe = new Stripe(secretKey);
  }

  async createCheckoutSession(params: CheckoutParams): Promise<{ url: string }> {
    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: params.email,
      line_items: [{ price: params.priceId, quantity: 1 }],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: { userId: params.userId },
      subscription_data: { metadata: { userId: params.userId } },
    });
    if (!session.url) throw new Error('Stripe did not return a checkout URL');
    return { url: session.url };
  }

  async createPortalSession(params: PortalParams): Promise<{ url: string }> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: params.customerId,
      return_url: params.returnUrl,
    });
    return { url: session.url };
  }

  async parseWebhookEvent(payload: Buffer, signature: string): Promise<WebhookEnvelope> {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
    } catch (err) {
      if (err instanceof Stripe.errors.StripeSignatureVerificationError) {
        throw new InvalidWebhookSignatureError();
      }
      throw err;
    }
    return {
      eventId: event.id,
      occurredAt: new Date(event.created * 1000),
      event: await this.mapEvent(event),
    };
  }

  private async mapEvent(event: Stripe.Event): Promise<SubscriptionEvent> {
    switch (event.type) {
      case 'checkout.session.completed':
        return this.handleCheckout(event.data.object);

      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const periodEnd = subscriptionPeriodEnd(sub);
        return {
          type: 'subscription_updated',
          subscriptionId: sub.id,
          status: sub.status as ProviderSubscriptionStatus,
          ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        };
      }

      case 'customer.subscription.deleted':
        return { type: 'subscription_deleted', subscriptionId: event.data.object.id };

      case 'invoice.paid': {
        const invoice = event.data.object;
        const subscriptionId = strId(invoice.parent?.subscription_details?.subscription ?? null);
        if (!subscriptionId) return { type: 'ignored' };
        const end = invoice.lines?.data?.[0]?.period?.end;
        return {
          type: 'invoice_paid',
          subscriptionId,
          ...(end ? { currentPeriodEnd: new Date(end * 1000) } : {}),
        };
      }

      default:
        return { type: 'ignored' };
    }
  }

  private async handleCheckout(session: Stripe.Checkout.Session): Promise<SubscriptionEvent> {
    if (session.mode !== 'subscription') return { type: 'ignored' };
    const userId = session.metadata?.userId;
    const subscriptionId = strId(session.subscription);
    const customerId = strId(session.customer);
    if (!userId || !subscriptionId || !customerId) return { type: 'ignored' };
    // La sesión de checkout no trae el fin de periodo: se lee de la suscripción real
    // (planes anuales, periodos de prueba…) en vez de suponer 30 días.
    const sub = await this.stripe.subscriptions.retrieve(subscriptionId);
    const currentPeriodEnd = subscriptionPeriodEnd(sub);
    if (!currentPeriodEnd) throw new Error('Stripe subscription without current_period_end');
    return { type: 'checkout_completed', userId, subscriptionId, customerId, currentPeriodEnd };
  }
}

function subscriptionPeriodEnd(sub: Stripe.Subscription): Date | undefined {
  const ends = (sub.items?.data ?? [])
    .map((i) => i.current_period_end)
    .filter((n): n is number => typeof n === 'number');
  return ends.length ? new Date(Math.max(...ends) * 1000) : undefined;
}

function strId(ref: string | { id: string } | null | undefined): string | undefined {
  if (!ref) return undefined;
  return typeof ref === 'string' ? ref : ref.id;
}
