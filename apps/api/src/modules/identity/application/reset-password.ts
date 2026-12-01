import { UnauthorizedError, ValidationError } from '../../../shared/domain/errors.js';
import type { Clock } from '../../../shared/application/ports.js';
import { assertPasswordPolicy } from '../domain/password-policy.js';
import type {
  EmailTokenStore,
  OpaqueTokenGenerator,
  PasswordHasher,
  RefreshTokenStore,
  UserRepository,
} from './ports.js';

export class ResetPassword {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: EmailTokenStore,
    private readonly opaque: OpaqueTokenGenerator,
    private readonly hasher: PasswordHasher,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly clock: Clock,
  ) {}

  async execute(rawToken: string, newPassword: string): Promise<void> {
    if (!rawToken) throw new ValidationError('Token requerido', 'MISSING_TOKEN');

    const hash = this.opaque.hash(rawToken);
    const record = await this.tokens.findByHash(hash, 'PASSWORD_RESET');

    if (!record) throw new UnauthorizedError('Token inválido', 'INVALID_RESET_TOKEN');
    if (record.usedAt) throw new UnauthorizedError('Token ya utilizado', 'RESET_TOKEN_USED');
    if (record.expiresAt < this.clock.now()) {
      throw new UnauthorizedError('Token expirado', 'RESET_TOKEN_EXPIRED');
    }

    const user = await this.users.findById(record.userId);
    if (!user) throw new UnauthorizedError('Usuario no encontrado', 'USER_NOT_FOUND');

    assertPasswordPolicy(newPassword, user.email);

    const passwordHash = await this.hasher.hash(newPassword);
    const now = this.clock.now();

    // Reclamar el token antes de cambiar nada: si dos peticiones llegan a la vez, solo una gana.
    if (!(await this.tokens.markUsed(record.id, now))) {
      throw new UnauthorizedError('Token ya utilizado', 'RESET_TOKEN_USED');
    }
    await this.users.updatePassword(record.userId, passwordHash);
    await this.refreshTokens.revokeAllForUser(record.userId, now);
  }
}
