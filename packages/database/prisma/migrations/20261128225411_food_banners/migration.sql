-- AlterTable
ALTER TABLE `banners` ADD COLUMN `foodId` VARCHAR(191) NULL,
    MODIFY `type` ENUM('EVENT', 'SPONSOR', 'FOOD') NOT NULL;

-- AddForeignKey
ALTER TABLE `banners` ADD CONSTRAINT `banners_foodId_fkey` FOREIGN KEY (`foodId`) REFERENCES `foods`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
