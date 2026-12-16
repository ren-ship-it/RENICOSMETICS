-- A refund the provider finally declines is recorded as failed, releasing its reserved value.
-- Appending an enum member is a lossless, repeatable change on MariaDB, MySQL and TiDB.
ALTER TABLE `refundOperations` MODIFY COLUMN `status` enum('pending','succeeded','failed') NOT NULL DEFAULT 'pending';
