-- AlterTable
ALTER TABLE `Subscription` ADD COLUMN `lastEventAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `ProcessedWebhookEvent` (
    `id` VARCHAR(255) NOT NULL,
    `processedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
