/* eslint-disable no-console */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { Argon2PasswordHasher } from './modules/identity/infrastructure/argon2-password-hasher.js';
import { ConsoleMailer } from './modules/identity/infrastructure/console-mailer.js';
import { CryptoOpaqueTokenGenerator } from './modules/identity/infrastructure/crypto-opaque-token-generator.js';
import { GoogleJwksVerifier } from './modules/identity/infrastructure/google-jwks-verifier.js';
import { JoseAccessTokenService } from './modules/identity/infrastructure/jose-access-token-service.js';
import { PrismaEmailTokenStore } from './modules/identity/infrastructure/prisma-email-token-store.js';
import { PrismaRefreshTokenStore } from './modules/identity/infrastructure/prisma-refresh-token-store.js';
import { PrismaUserRepository } from './modules/identity/infrastructure/prisma-user-repository.js';
import { SmtpMailer } from './modules/identity/infrastructure/smtp-mailer.js';
import {
  PrismaCatalogReader,
  PrismaHealthConsentReader,
  PrismaProfileRepository,
} from './modules/profile/infrastructure/prisma-profile-repository.js';
import { PrismaCatalogQueries } from './modules/catalog/infrastructure/prisma-catalog-queries.js';
import { PrismaNutritionPlanRepository } from './modules/nutrition/infrastructure/prisma-nutrition-plan-repository.js';
import { PrismaAthleteContextReader } from './modules/profile/infrastructure/prisma-athlete-context-reader.js';
import {
  PrismaExerciseCandidateReader,
  PrismaTrainingPlanRepository,
} from './modules/training/infrastructure/prisma-training.js';
import { PrismaWorkoutRepository } from './modules/workouts/infrastructure/prisma-workout-repository.js';
import { loadEnv } from './shared/infrastructure/config/env.js';
import { describeError } from './shared/infrastructure/logging.js';
import { FakePaymentGateway } from './modules/billing/infrastructure/fake-payment-gateway.js';
import { PrismaSubscriptionRepository } from './modules/billing/infrastructure/prisma-subscription-repository.js';
import { StripePaymentGateway } from './modules/billing/infrastructure/stripe-payment-gateway.js';
import { ClaudePlanPersonalizer } from './modules/training/infrastructure/claude-plan-personalizer.js';
import { PrismaEntitlementsReader } from './shared/infrastructure/persistence/prisma-entitlements-reader.js';
import { createPrismaClient } from './shared/infrastructure/persistence/prisma-client.js';
import { PrismaHealthChecker } from './shared/infrastructure/persistence/prisma-health-checker.js';
import { CryptoIdGenerator, SystemClock } from './shared/infrastructure/system.js';

const env = loadEnv();
/** Raíz del monorepo (este fichero compila a apps/api/dist/main.js). */
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
/** STATIC_DIR relativo se interpreta desde la raíz del repo, sea cual sea el cwd. */
const staticDir = env.STATIC_DIR ? resolve(repoRoot, env.STATIC_DIR) : '';
const prisma = createPrismaClient(env.DATABASE_URL);
const clock = new SystemClock();

const mailer = env.SMTP_HOST
  ? new SmtpMailer({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.SMTP_FROM,
    })
  : new ConsoleMailer();

const payments = env.STRIPE_SECRET_KEY
  ? new StripePaymentGateway(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET)
  : new FakePaymentGateway();

const server = createApp({
  config: {
    corsOrigins: env.CORS_ORIGINS,
    cookieSecure: env.COOKIE_SECURE,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    appUrl: env.APP_URL,
    ...(staticDir ? { staticDir } : {}),
  },
  clock,
  ids: new CryptoIdGenerator(),
  healthChecker: new PrismaHealthChecker(prisma),
  users: new PrismaUserRepository(prisma),
  refreshTokens: new PrismaRefreshTokenStore(prisma),
  emailTokens: new PrismaEmailTokenStore(prisma),
  hasher: new Argon2PasswordHasher(),
  accessTokens: new JoseAccessTokenService(env.JWT_ACCESS_SECRET),
  opaqueTokens: new CryptoOpaqueTokenGenerator(),
  google: new GoogleJwksVerifier(env.GOOGLE_CLIENT_ID),
  mailer,
  profiles: new PrismaProfileRepository(prisma),
  catalog: new PrismaCatalogReader(prisma),
  consent: new PrismaHealthConsentReader(prisma),
  entitlements: new PrismaEntitlementsReader(prisma, clock),
  catalogQueries: new PrismaCatalogQueries(prisma),
  athletes: new PrismaAthleteContextReader(prisma),
  exerciseCandidates: new PrismaExerciseCandidateReader(prisma),
  trainingPlans: new PrismaTrainingPlanRepository(prisma),
  nutritionPlans: new PrismaNutritionPlanRepository(prisma),
  workouts: new PrismaWorkoutRepository(prisma),
  payments,
  subscriptions: new PrismaSubscriptionRepository(prisma),
  stripePriceId: env.STRIPE_PRICE_ID,
  ...(env.ANTHROPIC_API_KEY
    ? { planPersonalizer: new ClaudePlanPersonalizer(env.ANTHROPIC_API_KEY) }
    : {}),
  logger: { error: (m, e) => console.error(m, describeError(e)) },
});

server.listen(env.PORT, () => console.log(`Corner API escuchando en :${env.PORT}`));

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
