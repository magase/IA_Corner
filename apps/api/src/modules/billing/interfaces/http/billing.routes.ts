import { ConflictError } from '../../../../shared/domain/errors.js';
import type { Authenticator, HttpResponse } from '../../../../shared/infrastructure/http/types.js';
import type { RateLimiter } from '../../../../shared/infrastructure/http/rate-limiter.js';
import type { Router } from '../../../../shared/infrastructure/http/router.js';
import { enforceUserRateLimit } from '../../../../shared/infrastructure/http/validation.js';
import type { CreateCheckoutSession } from '../../application/create-checkout-session.js';
import type { CreatePortalSession } from '../../application/create-portal-session.js';
import type { HandleSubscriptionWebhook } from '../../application/handle-subscription-webhook.js';
import { AlreadyPremiumError } from '../../application/create-checkout-session.js';
import { NoSubscriptionError } from '../../application/create-portal-session.js';

export interface BillingRoutesDeps {
  authenticate: Authenticator;
  checkout: CreateCheckoutSession;
  portal: CreatePortalSession;
  webhook: HandleSubscriptionWebhook;
  userEmailFn: (userId: string) => Promise<string | null>;
  /** Checkout/portal crean sesiones en el proveedor: límite por usuario. */
  limiter: RateLimiter;
}

export const STRIPE_WEBHOOK_PATH = '/api/v1/webhooks/stripe';

export function registerBillingRoutes(router: Router, d: BillingRoutesDeps): void {
  router.post('/api/v1/billing/checkout', async (req): Promise<HttpResponse> => {
    const userId = await d.authenticate(req);
    enforceUserRateLimit(userId, d.limiter, 'billing-checkout');
    const email = await d.userEmailFn(userId);
    if (!email) return { status: 400, body: { error: 'USER_NOT_FOUND' } };

    try {
      const { url } = await d.checkout.execute(userId, email);
      return { status: 200, body: { url } };
    } catch (err) {
      if (err instanceof AlreadyPremiumError) {
        throw new ConflictError(err.message, err.code);
      }
      throw err;
    }
  });

  router.post('/api/v1/billing/portal', async (req): Promise<HttpResponse> => {
    const userId = await d.authenticate(req);
    enforceUserRateLimit(userId, d.limiter, 'billing-portal');
    try {
      const { url } = await d.portal.execute(userId);
      return { status: 200, body: { url } };
    } catch (err) {
      if (err instanceof NoSubscriptionError) {
        return { status: 404, body: { error: err.code } };
      }
      throw err;
    }
  });

  router.post(STRIPE_WEBHOOK_PATH, async (req): Promise<HttpResponse> => {
    const signature = req.headers['stripe-signature'];
    if (!signature || !req.rawBody) {
      return { status: 400, body: { error: 'MISSING_SIGNATURE' } };
    }
    const sig = Array.isArray(signature) ? (signature[0] ?? '') : signature;
    await d.webhook.execute(req.rawBody, sig);
    return { status: 200, body: { received: true } };
  });
}
