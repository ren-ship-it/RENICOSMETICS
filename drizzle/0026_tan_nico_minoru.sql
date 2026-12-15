CREATE TABLE IF NOT EXISTS `refundApprovalRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`returnRequestId` int,
	`requestedById` int NOT NULL,
	`requestedByEmail` varchar(320),
	`amount` decimal(10,2) NOT NULL,
	`refundMethod` enum('stripe','store_credit') NOT NULL DEFAULT 'stripe',
	`restock` boolean NOT NULL DEFAULT false,
	`status` enum('pending','approved','rejected','completed') NOT NULL DEFAULT 'pending',
	`decisionNote` text,
	`reviewedById` int,
	`reviewedByEmail` varchar(320),
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `refundApprovalRequests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `staffRole` enum('owner','operations_manager','fulfilment','customer_care','content_editor') DEFAULT 'customer_care' NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `refundApprovalRequests_status_created_idx` ON `refundApprovalRequests` (`status`,`createdAt`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `refundApprovalRequests_order_idx` ON `refundApprovalRequests` (`orderId`);
