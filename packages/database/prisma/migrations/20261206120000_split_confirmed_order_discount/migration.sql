-- AlterTable
-- the existing discount was always set by the operator: keep its data as manualDiscount
ALTER TABLE `confirmed_orders` RENAME COLUMN `discount` TO `manualDiscount`;
ALTER TABLE `confirmed_orders` ADD COLUMN `campaignDiscount` DECIMAL(10, 2) NOT NULL DEFAULT 0;
