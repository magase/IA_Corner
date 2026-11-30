export interface CheckoutParams {
  userId: string;
  email: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
}

export interface PortalParams {
  customerId: string;
  returnUrl: string;
}

export interface PaymentGateway {
  createCheckoutSession(params: CheckoutParams): Promise<{ url: string }>;
  createPortalSession(params: PortalParams): Promise<{ url: string }>;
  parseWebhookEvent(payload: Buffer, signature: string): SubscriptionEvent;
}

export type SubscriptionEvent =
  | {
      type: 'checkout_completed';
      userId: string;
      subscriptionId: string;
      customerId: string;
      currentPeriodEnd: Date;
    }
  | {
      type: 'subscription_updated';
      subscriptionId: string;
      status: 'active' | 'past_due' | 'canceled' | 'unpaid';
      currentPeriodEnd: Date;
      cancelAtPeriodEnd: boolean;
    }
  | { type: 'subscription_deleted'; subscriptionId: string }
  | { type: 'invoice_paid'; subscriptionId: string; currentPeriodEnd: Date }
  | { type: 'ignored' };

export interface SubscriptionRecord {
  id: string;
  userId: string;
  tier: 'FREE' | 'PREMIUM';
  status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
  provider: 'FAKE' | 'STRIPE' | 'APPLE' | 'GOOGLE_PLAY';
  externalId: string | null;
  externalCustomerId: string | null;
  currentPeriodEnd: Date | null;
}

export interface SubscriptionRepository {
  findByUserId(userId: string): Promise<SubscriptionRecord | null>;
  findByExternalId(externalId: string): Promise<SubscriptionRecord | null>;
  upsertFromCheckout(
    userId: string,
    data: {
      tier: 'PREMIUM';
      status: 'ACTIVE';
      provider: 'STRIPE';
      externalId: string;
      externalCustomerId: string;
      currentPeriodEnd: Date;
    },
  ): Promise<void>;
  updateStatus(
    externalId: string,
    data: {
      status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
      currentPeriodEnd?: Date;
    },
  ): Promise<void>;
}
