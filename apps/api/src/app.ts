import type { Server } from 'node:http';
import {
  DeleteAccount,
  ExportMyData,
  GetMe,
  SetHealthConsent,
} from './modules/identity/application/account.js';
import { ForgotPassword } from './modules/identity/application/forgot-password.js';
import { LoginWithEmail } from './modules/identity/application/login-with-email.js';
import { LoginWithGoogle } from './modules/identity/application/login-with-google.js';
import { Logout } from './modules/identity/application/logout.js';
import type {
  AccessTokenService,
  EmailTokenStore,
  GoogleTokenVerifier,
  Mailer,
  OpaqueTokenGenerator,
  PasswordHasher,
  RefreshTokenStore,
  UserRepository,
} from './modules/identity/application/ports.js';
import { RefreshSession } from './modules/identity/application/refresh-session.js';
import { RegisterWithEmail } from './modules/identity/application/register-with-email.js';
import { ResendVerification } from './modules/identity/application/resend-verification.js';
import { ResetPassword } from './modules/identity/application/reset-password.js';
import { SendVerificationEmail } from './modules/identity/application/send-verification-email.js';
import { SessionIssuer } from './modules/identity/application/session-issuer.js';
import { VerifyEmail } from './modules/identity/application/verify-email.js';
import { bearerAuthenticator } from './modules/identity/interfaces/http/auth-guard.js';
import { registerAuthRoutes } from './modules/identity/interfaces/http/auth.routes.js';
import { registerMeRoutes } from './modules/identity/interfaces/http/me.routes.js';
import { GetHealth, type HealthChecker } from './modules/health/application/get-health.js';
import { registerHealthRoutes } from './modules/health/interfaces/http/health.routes.js';
import type {
  CatalogReader,
  HealthConsentReader,
  ProfileRepository,
} from './modules/profile/application/ports.js';
import {
  GetAthleteProfile,
  UpsertAthleteProfile,
} from './modules/profile/application/profile-use-cases.js';
import { registerProfileRoutes } from './modules/profile/interfaces/http/profile.routes.js';
import type { CatalogQueries } from './modules/catalog/application/ports.js';
import { CatalogService } from './modules/catalog/application/catalog-use-cases.js';
import { registerCatalogRoutes } from './modules/catalog/interfaces/http/catalog.routes.js';
import { CreateCheckoutSession } from './modules/billing/application/create-checkout-session.js';
import { CreatePortalSession } from './modules/billing/application/create-portal-session.js';
import { HandleSubscriptionWebhook } from './modules/billing/application/handle-subscription-webhook.js';
import type {
  PaymentGateway,
  SubscriptionRepository,
} from './modules/billing/application/ports.js';
import {
  registerBillingRoutes,
  STRIPE_WEBHOOK_PATH,
} from './modules/billing/interfaces/http/billing.routes.js';
import {
  GenerateNutritionPlan,
  GetActiveNutritionPlan,
  type NutritionPlanRepository,
} from './modules/nutrition/application/nutrition-use-cases.js';
import type {
  ExerciseCandidateReader,
  PlanPersonalizer,
  TrainingPlanRepository,
} from './modules/training/application/ports.js';
import {
  GenerateTrainingPlan,
  GetActiveTrainingPlan,
} from './modules/training/application/training-use-cases.js';
import { registerPlanRoutes } from './modules/training/interfaces/http/plans.routes.js';
import {
  WorkoutService,
  type WorkoutRepository,
} from './modules/workouts/application/workout-use-cases.js';
import { registerWorkoutRoutes } from './modules/workouts/interfaces/http/workouts.routes.js';
import type { AthleteContextReader } from './shared/application/athlete-context.js';
import type { EntitlementsReader } from './shared/application/entitlements.js';
import type { Clock, IdGenerator } from './shared/application/ports.js';
import {
  InMemoryRateLimiter,
  type RateLimiter,
} from './shared/infrastructure/http/rate-limiter.js';
import { Router } from './shared/infrastructure/http/router.js';
import { buildServer } from './shared/infrastructure/http/server.js';

export interface AppDeps {
  config: {
    corsOrigins: readonly string[];
    cookieSecure: boolean;
    trustProxyHops: number;
    appUrl: string;
    /** Build web de la app servida desde la API (mismo origen). Opcional. */
    staticDir?: string;
  };
  clock: Clock;
  ids: IdGenerator;
  healthChecker: HealthChecker;
  users: UserRepository;
  refreshTokens: RefreshTokenStore;
  emailTokens: EmailTokenStore;
  hasher: PasswordHasher;
  accessTokens: AccessTokenService;
  opaqueTokens: OpaqueTokenGenerator;
  google: GoogleTokenVerifier;
  mailer: Mailer;
  profiles: ProfileRepository;
  catalog: CatalogReader;
  consent: HealthConsentReader;
  entitlements: EntitlementsReader;
  catalogQueries: CatalogQueries;
  athletes: AthleteContextReader;
  exerciseCandidates: ExerciseCandidateReader;
  trainingPlans: TrainingPlanRepository;
  nutritionPlans: NutritionPlanRepository;
  workouts: WorkoutRepository;
  payments: PaymentGateway;
  subscriptions: SubscriptionRepository;
  stripePriceId: string;
  /** Premium (IA). Sin configurar en el MVP. */
  planPersonalizer?: PlanPersonalizer;
  /** Global: 300 req/min por IP. */
  rateLimiter?: RateLimiter;
  /** Credenciales y reautenticación: 10 intentos / 15 min por IP (y por usuario en reauth). */
  authRateLimiter?: RateLimiter;
  /** Refresh de sesión: 60 / 15 min por IP. */
  refreshRateLimiter?: RateLimiter;
  /** Checkout/portal de pagos: 10 / 15 min por usuario. */
  billingRateLimiter?: RateLimiter;
  /** Planes generados con IA (coste por llamada): 5 / 24 h por usuario. */
  aiPlanRateLimiter?: RateLimiter;
  logger?: { error: (msg: string, err?: unknown) => void };
}

/** Composition root: aquí se conectan puertos y adaptadores. */
export function createApp(d: AppDeps): Server {
  const router = new Router();
  const sessions = new SessionIssuer(
    d.accessTokens,
    d.refreshTokens,
    d.opaqueTokens,
    d.ids,
    d.clock,
  );
  const authenticate = bearerAuthenticator(d.accessTokens);
  const authLimiter = d.authRateLimiter ?? new InMemoryRateLimiter(10, 15 * 60_000);

  const verificationDeps = {
    users: d.users,
    tokens: d.emailTokens,
    opaque: d.opaqueTokens,
    mailer: d.mailer,
    ids: d.ids,
    clock: d.clock,
    appUrl: d.config.appUrl,
  };
  const sendVerification = new SendVerificationEmail(verificationDeps);

  registerHealthRoutes(router, new GetHealth(d.healthChecker));
  registerAuthRoutes(router, {
    register: new RegisterWithEmail(d.users, d.hasher, sessions, d.ids, d.clock, sendVerification),
    login: new LoginWithEmail(d.users, d.hasher, sessions),
    google: new LoginWithGoogle(d.users, d.google, d.refreshTokens, sessions, d.ids, d.clock),
    refresh: new RefreshSession(d.refreshTokens, d.opaqueTokens, d.users, sessions, d.clock),
    logout: new Logout(d.refreshTokens, d.opaqueTokens, d.clock),
    verifyEmail: new VerifyEmail(d.users, d.emailTokens, d.opaqueTokens, d.clock),
    resendVerification: new ResendVerification(d.users, sendVerification),
    forgotPassword: new ForgotPassword({
      ...verificationDeps,
      tokens: d.emailTokens,
    }),
    resetPassword: new ResetPassword(
      d.users,
      d.emailTokens,
      d.opaqueTokens,
      d.hasher,
      d.refreshTokens,
      d.clock,
    ),
    authenticate,
    limiter: authLimiter,
    refreshLimiter: d.refreshRateLimiter ?? new InMemoryRateLimiter(60, 15 * 60_000),
    cookieSecure: d.config.cookieSecure,
    now: () => d.clock.now(),
  });
  registerMeRoutes(router, {
    authenticate,
    getMe: new GetMe(d.users, d.entitlements),
    setHealthConsent: new SetHealthConsent(d.users, d.clock),
    exportData: new ExportMyData(d.users),
    deleteAccount: new DeleteAccount(d.users, d.hasher, d.google),
    reauthLimiter: authLimiter,
    cookieSecure: d.config.cookieSecure,
  });
  registerProfileRoutes(router, {
    authenticate,
    get: new GetAthleteProfile(d.profiles, d.consent),
    upsert: new UpsertAthleteProfile(d.profiles, d.catalog, d.consent, d.entitlements),
  });

  registerCatalogRoutes(router, new CatalogService(d.catalogQueries));
  registerPlanRoutes(router, {
    authenticate,
    generateTraining: new GenerateTrainingPlan(
      d.athletes,
      d.exerciseCandidates,
      d.trainingPlans,
      d.entitlements,
      d.clock,
      d.planPersonalizer ?? null,
    ),
    getTraining: new GetActiveTrainingPlan(d.trainingPlans, d.athletes),
    generateNutrition: new GenerateNutritionPlan(
      d.athletes,
      d.nutritionPlans,
      d.entitlements,
      d.clock,
    ),
    getNutrition: new GetActiveNutritionPlan(d.nutritionPlans, d.athletes, d.entitlements),
    aiPlanLimiter: d.aiPlanRateLimiter ?? new InMemoryRateLimiter(5, 24 * 60 * 60_000),
  });
  registerWorkoutRoutes(router, {
    authenticate,
    workouts: new WorkoutService(d.workouts, d.entitlements, d.clock),
  });
  registerBillingRoutes(router, {
    authenticate,
    checkout: new CreateCheckoutSession(
      d.payments,
      d.subscriptions,
      d.stripePriceId,
      d.config.appUrl,
    ),
    portal: new CreatePortalSession(d.payments, d.subscriptions, d.config.appUrl),
    webhook: new HandleSubscriptionWebhook(d.payments, d.subscriptions, d.clock),
    userEmailFn: async (userId) => (await d.users.findById(userId))?.email ?? null,
    limiter: d.billingRateLimiter ?? new InMemoryRateLimiter(10, 15 * 60_000),
  });

  return buildServer({
    router,
    corsOrigins: d.config.corsOrigins,
    trustProxyHops: d.config.trustProxyHops,
    rateLimiter: d.rateLimiter ?? new InMemoryRateLimiter(300, 60_000),
    rawBodyPaths: [STRIPE_WEBHOOK_PATH],
    ...(d.config.staticDir ? { staticDir: d.config.staticDir } : {}),
    ...(d.logger ? { logger: d.logger } : {}),
  });
}
