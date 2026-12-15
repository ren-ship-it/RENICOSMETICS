ALTER TABLE `commerceOutbox` ADD `status` varchar(16) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
-- Rows already delivered before this migration keep their delivered state.
UPDATE `commerceOutbox` SET `status` = 'delivered' WHERE `deliveredAt` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD `attempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD `lastError` varchar(255);--> statement-breakpoint
ALTER TABLE `commerceOutbox` ADD `nextAttemptAt` timestamp;--> statement-breakpoint
CREATE INDEX `outbox_due` ON `commerceOutbox` (`status`,`nextAttemptAt`);