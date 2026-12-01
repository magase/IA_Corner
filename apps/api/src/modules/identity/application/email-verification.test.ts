import { beforeEach, describe, expect, it } from 'vitest';
import {
  FakeHasher,
  FakeMailer,
  FixedClock,
  InMemoryEmailTokens,
  InMemoryRefreshTokens,
  InMemoryUsers,
  SequentialIds,
  SequentialOpaqueTokens,
  FakeAccessTokens,
} from '../../../../test/fakes/index.js';
import { RegisterWithEmail, type RegisterWithEmailInput } from './register-with-email.js';
import { SendVerificationEmail, VERIFICATION_TOKEN_TTL_MS } from './send-verification-email.js';
import { VerifyEmail } from './verify-email.js';
import { ResendVerification } from './resend-verification.js';
import { ForgotPassword, RESET_TOKEN_TTL_MS } from './forgot-password.js';
import { ResetPassword } from './reset-password.js';
import { SessionIssuer } from './session-issuer.js';

const ctx = { userAgent: 'vitest' };
const valid: RegisterWithEmailInput = {
  email: 'Test@Corner.app',
  password: 'golpe-recto-2026',
  displayName: 'Test',
  birthDate: '1995-05-10',
  locale: 'es',
  acceptTerms: true,
};

function setup() {
  const clock = new FixedClock();
  const ids = new SequentialIds();
  const users = new InMemoryUsers();
  const hasher = new FakeHasher();
  const refreshStore = new InMemoryRefreshTokens();
  const opaqueTokens = new SequentialOpaqueTokens();
  const emailTokens = new InMemoryEmailTokens();
  const mailer = new FakeMailer();
  const sessions = new SessionIssuer(
    new FakeAccessTokens(),
    refreshStore,
    opaqueTokens,
    ids,
    clock,
  );

  const verificationDeps = {
    users,
    tokens: emailTokens,
    opaque: opaqueTokens,
    mailer,
    ids,
    clock,
    appUrl: 'http://localhost:4200',
  };
  const sendVerification = new SendVerificationEmail(verificationDeps);

  return {
    clock,
    ids,
    users,
    hasher,
    refreshStore,
    opaqueTokens,
    emailTokens,
    mailer,
    register: new RegisterWithEmail(users, hasher, sessions, ids, clock, sendVerification),
    sendVerification,
    verifyEmail: new VerifyEmail(users, emailTokens, opaqueTokens, clock),
    resendVerification: new ResendVerification(users, sendVerification),
    forgotPassword: new ForgotPassword(verificationDeps),
    resetPassword: new ResetPassword(users, emailTokens, opaqueTokens, hasher, refreshStore, clock),
  };
}

let s: ReturnType<typeof setup>;
beforeEach(() => {
  s = setup();
});

describe('SendVerificationEmail', () => {
  it('sends a verification email after register', async () => {
    await s.register.execute(valid, ctx);
    // Fire-and-forget: await microtasks
    await new Promise((r) => setTimeout(r, 10));
    expect(s.mailer.sent).toHaveLength(1);
    expect(s.mailer.sent[0]!.to).toBe('test@corner.app');
    expect(s.mailer.sent[0]!.subject).toContain('Verifica');
  });

  it('does not send if already verified', async () => {
    const session = await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    s.mailer.sent.length = 0;
    s.users.users.get(session.user.id)!.emailVerifiedAt = new Date();
    await s.sendVerification.execute(session.user.id);
    expect(s.mailer.sent).toHaveLength(0);
  });
});

describe('VerifyEmail', () => {
  it('verifies a valid token', async () => {
    const session = await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'EMAIL_VERIFICATION',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await s.verifyEmail.execute(rawToken);
    const user = await s.users.findById(session.user.id);
    expect(user!.emailVerifiedAt).toBeTruthy();
  });

  it('rejects expired tokens', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    s.clock.advance(VERIFICATION_TOKEN_TTL_MS + 1);
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'EMAIL_VERIFICATION',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await expect(s.verifyEmail.execute(rawToken)).rejects.toMatchObject({
      reason: 'EMAIL_TOKEN_EXPIRED',
    });
  });

  it('rejects already used tokens', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'EMAIL_VERIFICATION',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await s.verifyEmail.execute(rawToken);
    await expect(s.verifyEmail.execute(rawToken)).rejects.toMatchObject({
      reason: 'EMAIL_TOKEN_USED',
    });
  });

  it('rejects unknown tokens', async () => {
    await expect(s.verifyEmail.execute('nope')).rejects.toMatchObject({
      reason: 'INVALID_EMAIL_TOKEN',
    });
  });
});

describe('ResendVerification', () => {
  it('sends a new verification email', async () => {
    const session = await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    s.mailer.sent.length = 0;
    await s.resendVerification.execute(session.user.id);
    expect(s.mailer.sent).toHaveLength(1);
  });

  it('rejects if already verified', async () => {
    const session = await s.register.execute(valid, ctx);
    s.users.users.get(session.user.id)!.emailVerifiedAt = new Date();
    await expect(s.resendVerification.execute(session.user.id)).rejects.toMatchObject({
      reason: 'EMAIL_ALREADY_VERIFIED',
    });
  });
});

describe('ForgotPassword', () => {
  it('sends a reset email for existing email accounts', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    s.mailer.sent.length = 0;
    await s.forgotPassword.execute('test@corner.app');
    expect(s.mailer.sent).toHaveLength(1);
    expect(s.mailer.sent[0]!.subject).toContain('contraseña');
  });

  it('does not reveal if the email does not exist', async () => {
    await s.forgotPassword.execute('ghost@corner.app');
    expect(s.mailer.sent).toHaveLength(0);
  });
});

describe('ResetPassword', () => {
  it('resets the password and revokes all sessions', async () => {
    const session = await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    s.mailer.sent.length = 0;
    await s.forgotPassword.execute('test@corner.app');
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'PASSWORD_RESET',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await s.resetPassword.execute(rawToken, 'nueva-clave-segura-2026');
    const user = await s.users.findById(session.user.id);
    expect(user!.passwordHash).toBe('hashed:nueva-clave-segura-2026');
    expect(s.refreshStore.activeFor(session.user.id)).toHaveLength(0);
  });

  it('rejects expired reset tokens', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    await s.forgotPassword.execute('test@corner.app');
    s.clock.advance(RESET_TOKEN_TTL_MS + 1);
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'PASSWORD_RESET',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await expect(
      s.resetPassword.execute(rawToken, 'nueva-clave-segura-2026'),
    ).rejects.toMatchObject({ reason: 'RESET_TOKEN_EXPIRED' });
  });

  it('only lets one of two concurrent resets use the same token', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    await s.forgotPassword.execute('test@corner.app');
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'PASSWORD_RESET',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    const results = await Promise.allSettled([
      s.resetPassword.execute(rawToken, 'primera-clave-segura-2026'),
      s.resetPassword.execute(rawToken, 'segunda-clave-segura-2026'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { reason: 'RESET_TOKEN_USED' },
    });
  });

  it('rejects weak new passwords', async () => {
    await s.register.execute(valid, ctx);
    await new Promise((r) => setTimeout(r, 10));
    await s.forgotPassword.execute('test@corner.app');
    const tokenRecord = [...s.emailTokens.records.values()].find(
      (r) => r.purpose === 'PASSWORD_RESET',
    )!;
    const rawToken = findRawToken(s.opaqueTokens, tokenRecord.tokenHash);
    await expect(s.resetPassword.execute(rawToken, 'corta')).rejects.toMatchObject({
      reason: 'WEAK_PASSWORD',
    });
  });
});

/** SequentialOpaqueTokens generates rt-1, rt-2, etc. Find which one hashes to the stored hash. */
function findRawToken(opaque: SequentialOpaqueTokens, targetHash: string): string {
  for (let i = 1; i <= 100; i++) {
    const candidate = `rt-${i}`;
    if (opaque.hash(candidate) === targetHash) return candidate;
  }
  throw new Error(`No raw token found for hash ${targetHash}`);
}
