import type { Clock, IdGenerator } from '../../../shared/application/ports.js';
import type { EmailTokenStore, Mailer, OpaqueTokenGenerator, UserRepository } from './ports.js';

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 h

export interface ForgotPasswordDeps {
  users: UserRepository;
  tokens: EmailTokenStore;
  opaque: OpaqueTokenGenerator;
  mailer: Mailer;
  ids: IdGenerator;
  clock: Clock;
  appUrl: string;
}

export class ForgotPassword {
  constructor(private readonly d: ForgotPasswordDeps) {}

  /** Siempre devuelve sin error para no revelar si el email existe. */
  async execute(email: string): Promise<void> {
    const user = await this.d.users.findByEmail(email.trim().toLowerCase());
    if (!user || !user.passwordHash) return;

    await this.d.tokens.revokeAllForUser(user.id, 'PASSWORD_RESET');

    const raw = this.d.opaque.generate();
    const now = this.d.clock.now();
    await this.d.tokens.save({
      id: this.d.ids.next(),
      userId: user.id,
      tokenHash: this.d.opaque.hash(raw),
      purpose: 'PASSWORD_RESET',
      expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
      usedAt: null,
      createdAt: now,
    });

    const link = `${this.d.appUrl}/reset-password?token=${encodeURIComponent(raw)}`;
    await this.d.mailer.send(
      user.email,
      'Restablecer contraseña — Corner',
      resetHtml(user.displayName, link),
    );
  }
}

function resetHtml(name: string, link: string): string {
  return `<div style="font-family:sans-serif;max-width:480px;margin:0 auto">
<h2>Hola ${escapeHtml(name)}</h2>
<p>Recibimos una solicitud para restablecer tu contraseña en Corner.</p>
<p style="text-align:center;margin:24px 0">
  <a href="${escapeHtml(link)}" style="background:#D32F2F;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold">Restablecer contraseña</a>
</p>
<p style="font-size:13px;color:#666">Si no solicitaste esto, ignora este mensaje. El enlace caduca en 1 hora.</p>
</div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
