import type { PaymentGateway, SubscriptionRepository } from './ports.js';

export class CreateCheckoutSession {
  constructor(
    private readonly payments: PaymentGateway,
    private readonly subscriptions: SubscriptionRepository,
    private readonly priceId: string,
    private readonly appUrl: string,
  ) {}

  async execute(userId: string, email: string): Promise<{ url: string }> {
    // TODO: revertir bypass — permite checkout múltiples veces mientras se prueba Stripe
    // const existing = await this.subscriptions.findByUserId(userId);
    // if (existing?.tier === 'PREMIUM' && existing.status === 'ACTIVE') {
    //   throw new AlreadyPremiumError();
    // }

    return this.payments.createCheckoutSession({
      userId,
      email,
      priceId: this.priceId,
      successUrl: `${this.appUrl}/premium?checkout=success`,
      cancelUrl: `${this.appUrl}/premium?checkout=cancel`,
    });
  }
}

export class AlreadyPremiumError extends Error {
  readonly code = 'ALREADY_PREMIUM';
  constructor() {
    super('User already has an active premium subscription');
  }
}
