import { ValidationError } from '../../../shared/domain/errors.js';
import type { UserRepository } from './ports.js';
import type { SendVerificationEmail } from './send-verification-email.js';

export class ResendVerification {
  constructor(
    private readonly users: UserRepository,
    private readonly sender: SendVerificationEmail,
  ) {}

  async execute(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) return;
    if (user.emailVerifiedAt) {
      throw new ValidationError('El email ya está verificado', 'EMAIL_ALREADY_VERIFIED');
    }
    await this.sender.execute(userId);
  }
}
