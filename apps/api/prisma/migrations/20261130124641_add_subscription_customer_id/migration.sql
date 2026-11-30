-- AlterTable
ALTER TABLE `Subscription` ADD COLUMN `externalCustomerId` VARCHAR(255) NULL;

-- CreateIndex
CREATE INDEX `Subscription_externalId_idx` ON `Subscription`(`externalId`);

-- CreateIndex
CREATE INDEX `Subscription_externalCustomerId_idx` ON `Subscription`(`externalCustomerId`);
