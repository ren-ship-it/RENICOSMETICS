CREATE TABLE IF NOT EXISTS `orderTimelineEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`message` varchar(512) NOT NULL,
	`visibleToCustomer` boolean NOT NULL DEFAULT true,
	`createdBy` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orderTimelineEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `status` enum('pending','processing','ready_to_pick','picking','packed','shipped','delivered','cancelled','refunded') NOT NULL DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE `orders` ADD COLUMN IF NOT EXISTS `pickedAt` timestamp;--> statement-breakpoint
ALTER TABLE `orders` ADD COLUMN IF NOT EXISTS `packedAt` timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `orderTimelineEvents_order_created_idx` ON `orderTimelineEvents` (`orderId`,`createdAt`);
