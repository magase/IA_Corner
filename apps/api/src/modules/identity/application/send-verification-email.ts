import type { Clock, IdGenerator } from '../../../shared/application/ports.js';
import type { EmailTokenStore, Mailer, OpaqueTokenGenerator, UserRepository } from './ports.js';

export const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 h

export interface VerificationEmailDeps {
  users: UserRepository;
  tokens: EmailTokenStore;
  opaque: OpaqueTokenGenerator;
  mailer: Mailer;
  ids: IdGenerator;
  clock: Clock;
  appUrl: string;
}

export class SendVerificationEmail {
  constructor(private readonly d: VerificationEmailDeps) {}

  async execute(userId: string): Promise<void> {
    const user = await this.d.users.findById(userId);
    if (!user || user.emailVerifiedAt) return;

    await this.d.tokens.revokeAllForUser(userId, 'EMAIL_VERIFICATION');

    const raw = this.d.opaque.generate();
    const now = this.d.clock.now();
    await this.d.tokens.save({
      id: this.d.ids.next(),
      userId,
      tokenHash: this.d.opaque.hash(raw),
      purpose: 'EMAIL_VERIFICATION',
      expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
      usedAt: null,
      createdAt: now,
    });

    const link = `${this.d.appUrl}/verify-email?token=${encodeURIComponent(raw)}`;
    await this.d.mailer.send(
      user.email,
      'Verifica tu email — Corner',
      verificationHtml(user.displayName, link),
    );
  }
}

function verificationHtml(name: string, link: string): string {
  return `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
<h2>¡Hola ${escapeHtml(name)}!</h2>
<p>Pulsa el botón para verificar tu email en Corner:</p>
<p style="text-align:center;margin:24px 0">
  <a href="${escapeHtml(link)}" style="background:#D32F2F;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold">Verificar email</a>
</p>
<p style="font-size:13px;color:#666">Si no creaste una cuenta en Corner, ignora este mensaje. El enlace caduca en 24 horas.</p>
</div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
