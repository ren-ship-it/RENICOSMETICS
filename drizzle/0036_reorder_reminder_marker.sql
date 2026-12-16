-- Idempotent so an interrupted deploy can be re-run on TiDB.
ALTER TABLE `orders` ADD COLUMN IF NOT EXISTS `reorderReminderSentAt` timestamp;
