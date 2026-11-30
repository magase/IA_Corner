import Stripe from 'stripe';
import type {
  CheckoutParams,
  PaymentGateway,
  PortalParams,
  SubscriptionEvent,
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

  parseWebhookEvent(payload: Buffer, signature: string): SubscriptionEvent {
    const event = this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
    return this.mapEvent(event);
  }

  private mapEvent(event: Stripe.Event): SubscriptionEvent {
    switch (event.type) {
      case 'checkout.session.completed':
        return this.handleCheckout(event.data.object as Stripe.Checkout.Session);

      case 'customer.subscription.updated':
        return this.handleSubUpdated(event.data.object as Stripe.Subscription);

      case 'customer.subscription.deleted':
        return {
          type: 'subscription_deleted',
          subscriptionId: (event.data.object as Stripe.Subscription).id,
        };

      case 'invoice.paid':
        return this.handleInvoicePaid(event.data.object as Stripe.Invoice);

      default:
        return { type: 'ignored' };
    }
  }

  private handleCheckout(session: Stripe.Checkout.Session): SubscriptionEvent {
    if (session.mode !== 'subscription') return { type: 'ignored' };
    const userId = session.metadata?.userId;
    const subscriptionId = strId(session.subscription);
    const customerId = strId(session.customer);
    if (!userId || !subscriptionId || !customerId) return { type: 'ignored' };
    return {
      type: 'checkout_completed',
      userId,
      subscriptionId,
      customerId,
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    };
  }

  private handleSubUpdated(sub: Stripe.Subscription): SubscriptionEvent {
    const periodEnd = sub.items?.data?.[0]?.current_period_end;
    return {
      type: 'subscription_updated',
      subscriptionId: sub.id,
      status: sub.status as 'active' | 'past_due' | 'canceled' | 'unpaid',
      currentPeriodEnd: periodEnd
        ? new Date(periodEnd * 1000)
        : new Date(Date.now() + 30 * 86_400_000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
  }

  private handleInvoicePaid(invoice: Stripe.Invoice): SubscriptionEvent {
    const subscriptionId = strId(invoice.parent?.subscription_details?.subscription ?? null);
    if (!subscriptionId) return { type: 'ignored' };
    const periodEnd = invoice.lines?.data?.[0]?.period?.end;
    return {
      type: 'invoice_paid',
      subscriptionId,
      currentPeriodEnd: periodEnd
        ? new Date(periodEnd * 1000)
        : new Date(Date.now() + 30 * 86_400_000),
    };
  }
}

function strId(ref: string | { id: string } | null | undefined): string | undefined {
  if (!ref) return undefined;
  return typeof ref === 'string' ? ref : ref.id;
}
