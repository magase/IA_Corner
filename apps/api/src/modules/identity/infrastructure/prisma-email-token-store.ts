import type { PrismaClient } from '@prisma/client';
import type { EmailTokenPurpose, EmailTokenRecord, EmailTokenStore } from '../application/ports.js';

export class PrismaEmailTokenStore implements EmailTokenStore {
  constructor(private readonly db: PrismaClient) {}

  async save(record: EmailTokenRecord): Promise<void> {
    await this.db.emailToken.create({
      data: {
        id: record.id,
        userId: record.userId,
        tokenHash: record.tokenHash,
        purpose: record.purpose,
        expiresAt: record.expiresAt,
        usedAt: record.usedAt,
        createdAt: record.createdAt,
      },
    });
  }

  async findByHash(
    tokenHash: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | null> {
    const r = await this.db.emailToken.findFirst({ where: { tokenHash, purpose } });
    return r
      ? {
          id: r.id,
          userId: r.userId,
          tokenHash: r.tokenHash,
          purpose: r.purpose as EmailTokenPurpose,
          expiresAt: r.expiresAt,
          usedAt: r.usedAt,
          createdAt: r.createdAt,
        }
      : null;
  }

  async markUsed(id: string, at: Date): Promise<boolean> {
    const { count } = await this.db.emailToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  async revokeAllForUser(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.db.emailToken.deleteMany({ where: { userId, purpose, usedAt: null } });
  }
}
