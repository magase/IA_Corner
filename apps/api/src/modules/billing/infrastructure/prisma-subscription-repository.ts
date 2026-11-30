import type { PrismaClient } from '@prisma/client';
import type { SubscriptionRecord, SubscriptionRepository } from '../application/ports.js';

export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByUserId(userId: string): Promise<SubscriptionRecord | null> {
    const row = await this.db.subscription.findUnique({ where: { userId } });
    return row ? this.toRecord(row) : null;
  }

  async findByExternalId(externalId: string): Promise<SubscriptionRecord | null> {
    const row = await this.db.subscription.findFirst({ where: { externalId } });
    return row ? this.toRecord(row) : null;
  }

  async upsertFromCheckout(
    userId: string,
    data: {
      tier: 'PREMIUM';
      status: 'ACTIVE';
      provider: 'STRIPE';
      externalId: string;
      externalCustomerId: string;
      currentPeriodEnd: Date;
    },
  ): Promise<void> {
    await this.db.subscription.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }

  async updateStatus(
    externalId: string,
    data: { status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED'; currentPeriodEnd?: Date },
  ): Promise<void> {
    const sub = await this.db.subscription.findFirst({ where: { externalId } });
    if (!sub) return;
    await this.db.subscription.update({
      where: { id: sub.id },
      data: {
        status: data.status,
        ...(data.currentPeriodEnd !== undefined ? { currentPeriodEnd: data.currentPeriodEnd } : {}),
      },
    });
  }

  private toRecord(row: {
    id: string;
    userId: string;
    tier: string;
    status: string;
    provider: string;
    externalId: string | null;
    externalCustomerId: string | null;
    currentPeriodEnd: Date | null;
  }): SubscriptionRecord {
    return {
      id: row.id,
      userId: row.userId,
      tier: row.tier as SubscriptionRecord['tier'],
      status: row.status as SubscriptionRecord['status'],
      provider: row.provider as SubscriptionRecord['provider'],
      externalId: row.externalId,
      externalCustomerId: row.externalCustomerId,
      currentPeriodEnd: row.currentPeriodEnd,
    };
  }
}
