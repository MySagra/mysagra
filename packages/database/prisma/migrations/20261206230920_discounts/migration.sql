-- CreateTable
CREATE TABLE `discount_campaigns` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(250) NULL,
    `type` ENUM('FIXED', 'PERCENT') NOT NULL,
    `value` DECIMAL(10, 2) NOT NULL,
    `validFrom` DATETIME(3) NULL,
    `validTo` DATETIME(3) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `discount_codes` (
    `code` VARCHAR(191) NOT NULL,
    `campaignId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `redeemAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `discount_codes_orderId_key`(`orderId`),
    INDEX `discount_codes_campaignId_idx`(`campaignId`),
    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `discount_codes` ADD CONSTRAINT `discount_codes_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `discount_campaigns`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `discount_codes` ADD CONSTRAINT `discount_codes_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
