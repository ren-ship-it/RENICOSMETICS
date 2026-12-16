-- Idempotent (IF NOT EXISTS) so an interrupted deploy can be re-run on TiDB, whose DDL is not transactional.
ALTER TABLE `commerceOutbox` ADD COLUMN IF NOT EXISTS `status` varchar(16) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
-- Rows already delivered before this migration keep their delivered state.
UPDATE `commerceOutbox` SET `status` = 'delivered' WHERE `deliveredAt` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD COLUMN IF NOT EXISTS `attempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD COLUMN IF NOT EXISTS `lastError` varchar(255);--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD COLUMN IF NOT EXISTS `nextAttemptAt` timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `outbox_due` ON `commerceOutbox` (`status`,`nextAttemptAt`);