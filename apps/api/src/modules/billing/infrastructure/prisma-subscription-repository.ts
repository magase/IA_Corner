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
    eventAt: Date,
  ): Promise<void> {
    const row = { ...data, lastEventAt: eventAt };
    await this.db.$transaction(async (tx) => {
      const existing = await tx.subscription.findUnique({ where: { userId } });
      if (!existing) {
        await tx.subscription.create({ data: { userId, ...row } });
        return;
      }
      // Un evento más reciente de la misma suscripción ya se aplicó: no retroceder.
      const stale =
        existing.externalId === data.externalId &&
        existing.lastEventAt !== null &&
        existing.lastEventAt > eventAt;
      if (!stale) await tx.subscription.update({ where: { userId }, data: row });
    });
  }

  async updateStatus(
    externalId: string,
    data: { status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED'; currentPeriodEnd?: Date },
    eventAt: Date,
  ): Promise<void> {
    // Condición en el propio UPDATE: atómico frente a webhooks concurrentes o desordenados.
    await this.db.subscription.updateMany({
      where: {
        externalId,
        OR: [{ lastEventAt: null }, { lastEventAt: { lte: eventAt } }],
      },
      data: {
        status: data.status,
        lastEventAt: eventAt,
        ...(data.currentPeriodEnd !== undefined ? { currentPeriodEnd: data.currentPeriodEnd } : {}),
      },
    });
  }

  async hasProcessedEvent(eventId: string): Promise<boolean> {
    return (await this.db.processedWebhookEvent.count({ where: { id: eventId } })) > 0;
  }

  async recordProcessedEvent(eventId: string, at: Date): Promise<void> {
    await this.db.processedWebhookEvent.upsert({
      where: { id: eventId },
      create: { id: eventId, processedAt: at },
      update: {},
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
