import { ValidationError } from '../../../shared/domain/errors.js';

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
  /** Verifica la firma y traduce el evento. Firma inválida → `InvalidWebhookSignatureError`. */
  parseWebhookEvent(payload: Buffer, signature: string): Promise<WebhookEnvelope>;
}

/** Firma del webhook ausente o incorrecta: la API responde 400. */
export class InvalidWebhookSignatureError extends ValidationError {
  constructor() {
    super('Firma de webhook no válida', 'INVALID_WEBHOOK_SIGNATURE');
  }
}

export interface WebhookEnvelope {
  /** Id del evento en el proveedor: sirve para descartar reenvíos. */
  eventId: string;
  /** Cuándo se generó el evento: sirve para descartar eventos que llegan desordenados. */
  occurredAt: Date;
  event: SubscriptionEvent;
}

export type ProviderSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'unpaid'
  | 'canceled'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused';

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
      status: ProviderSubscriptionStatus;
      /** Ausente si el proveedor no lo informa: se conserva el valor guardado. */
      currentPeriodEnd?: Date;
      cancelAtPeriodEnd: boolean;
    }
  | { type: 'subscription_deleted'; subscriptionId: string }
  | { type: 'invoice_paid'; subscriptionId: string; currentPeriodEnd?: Date }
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
    eventAt: Date,
  ): Promise<void>;
  /**
   * Aplica el cambio solo si `eventAt` no es anterior al último evento aplicado
   * (los webhooks pueden llegar desordenados).
   */
  updateStatus(
    externalId: string,
    data: {
      status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';
      currentPeriodEnd?: Date;
    },
    eventAt: Date,
  ): Promise<void>;
  hasProcessedEvent(eventId: string): Promise<boolean>;
  /** Idempotente: registrar dos veces el mismo id no falla. */
  recordProcessedEvent(eventId: string, at: Date): Promise<void>;
}
