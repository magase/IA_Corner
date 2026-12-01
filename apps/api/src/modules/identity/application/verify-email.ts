import { UnauthorizedError, ValidationError } from '../../../shared/domain/errors.js';
import type { Clock } from '../../../shared/application/ports.js';
import type { EmailTokenStore, OpaqueTokenGenerator, UserRepository } from './ports.js';

export class VerifyEmail {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: EmailTokenStore,
    private readonly opaque: OpaqueTokenGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(rawToken: string): Promise<void> {
    if (!rawToken) throw new ValidationError('Token requerido', 'MISSING_TOKEN');

    const hash = this.opaque.hash(rawToken);
    const record = await this.tokens.findByHash(hash, 'EMAIL_VERIFICATION');

    if (!record) throw new UnauthorizedError('Token inválido', 'INVALID_EMAIL_TOKEN');
    if (record.usedAt) throw new UnauthorizedError('Token ya utilizado', 'EMAIL_TOKEN_USED');
    if (record.expiresAt < this.clock.now()) {
      throw new UnauthorizedError('Token expirado', 'EMAIL_TOKEN_EXPIRED');
    }

    if (!(await this.tokens.markUsed(record.id, this.clock.now()))) {
      throw new UnauthorizedError('Token ya utilizado', 'EMAIL_TOKEN_USED');
    }
    await this.users.markEmailVerified(record.userId, this.clock.now());
  }
}
