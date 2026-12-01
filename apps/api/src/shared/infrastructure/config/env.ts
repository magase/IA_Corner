import { z } from 'zod';

const list = (s: string) =>
  s
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const bool = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

/** Remitente de desarrollo: es un dominio ajeno y en producción fallaría SPF/DKIM/DMARC. */
const DEV_SMTP_FROM = 'Corner <noreply@corner.app>';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  CORS_ORIGINS: z.string().default('http://localhost:4200').transform(list),
  JWT_ACCESS_SECRET: z.string().min(32),
  /** Uno o varios client IDs (web, iOS, Android) separados por comas. */
  GOOGLE_CLIENT_ID: z.string().default('').transform(list),
  /** Por defecto true. Solo false para desarrollo local por HTTP. */
  COOKIE_SECURE: bool,
  /** Número de proxies inversos propios delante de la API. 0 = ignorar X-Forwarded-For. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  /** URL base de la app (para enlaces en emails). */
  APP_URL: z.string().url().default('http://localhost:4200'),
  /** SMTP — vacío = ConsoleMailer (dev). */
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().min(0).max(65535).default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default(DEV_SMTP_FROM),
  /** Stripe — vacío = FakePaymentGateway (dev). */
  STRIPE_SECRET_KEY: z.string().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().default(''),
  STRIPE_PRICE_ID: z.string().default(''),
  /** Anthropic — vacío = sin personalización IA. */
  ANTHROPIC_API_KEY: z.string().default(''),
  /** Carpeta con la build web de la app para servirla desde la API. Vacío = solo API. */
  STATIC_DIR: z.string().default(''),
});

/** En producción no se permiten los sustitutos de desarrollo ni la configuración insegura. */
function productionIssues(e: z.infer<typeof EnvSchema>): string[] {
  if (e.NODE_ENV !== 'production') return [];
  const issues: string[] = [];
  const required = [
    // ConsoleMailer escribiría en los logs los enlaces con tokens de verificación/recuperación.
    'SMTP_HOST',
    'SMTP_USER',
    'SMTP_PASS',
    // FakePaymentGateway es solo para desarrollo.
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_PRICE_ID',
  ] as const;
  for (const key of required) {
    if (!e[key]) issues.push(`${key}: obligatorio en producción`);
  }
  if (e.SMTP_FROM === DEV_SMTP_FROM) {
    issues.push('SMTP_FROM: usa una dirección del dominio autenticado del buzón SMTP');
  }
  if (e.COOKIE_SECURE === false) issues.push('COOKIE_SECURE: no puede ser false en producción');
  if (!e.APP_URL.startsWith('https://')) issues.push('APP_URL: debe usar https en producción');
  return issues;
}

type RawEnv = z.infer<typeof EnvSchema>;
export type Env = Omit<RawEnv, 'COOKIE_SECURE'> & { COOKIE_SECURE: boolean };

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuración inválida: ${issues}`);
  }
  const e = parsed.data;
  const prodIssues = productionIssues(e);
  if (prodIssues.length > 0) throw new Error(`Configuración inválida: ${prodIssues.join('; ')}`);
  // Seguro por defecto: desactivarlo exige COOKIE_SECURE=false explícito.
  return { ...e, COOKIE_SECURE: e.COOKIE_SECURE ?? true };
}
