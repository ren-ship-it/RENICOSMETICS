CREATE TABLE `accountClaims` (
	`tokenHash` varchar(64) NOT NULL,
	`customerId` int NOT NULL,
	`passwordHash` varchar(256) NOT NULL,
	`acceptsMarketing` boolean NOT NULL DEFAULT false,
	`expiresAt` timestamp NOT NULL,
	CONSTRAINT `accountClaims_tokenHash` PRIMARY KEY(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `checkoutAttempts` (
	`id` varchar(36) NOT NULL,
	`requestHash` varchar(64) NOT NULL,
	`orderNumber` varchar(32) NOT NULL,
	`sessionId` varchar(128),
	`status` enum('reserved','paid','released') NOT NULL DEFAULT 'reserved',
	`snapshot` json NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `checkoutAttempts_id` PRIMARY KEY(`id`),
	CONSTRAINT `checkoutAttempts_orderNumber_unique` UNIQUE(`orderNumber`),
	CONSTRAINT `checkoutAttempts_sessionId_unique` UNIQUE(`sessionId`)
);
--> statement-breakpoint
CREATE TABLE `commerceOutbox` (
	`id` varchar(100) NOT NULL,
	`kind` varchar(32) NOT NULL,
	`payload` json NOT NULL,
	`deliveredAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `commerceOutbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `refundOperations` (
	`id` varchar(36) NOT NULL,
	`requestKey` varchar(128) NOT NULL,
	`orderId` int NOT NULL,
	`returnId` int,
	`amount` decimal(10,2) NOT NULL,
	`method` enum('stripe','store_credit') NOT NULL,
	`status` enum('pending','succeeded') NOT NULL DEFAULT 'pending',
	`stripeRefundId` varchar(128),
	`restock` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `refundOperations_id` PRIMARY KEY(`id`),
	CONSTRAINT `refundOperations_requestKey_unique` UNIQUE(`requestKey`),
	CONSTRAINT `refundOperations_returnId_unique` UNIQUE(`returnId`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `refundedAmount` decimal(10,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `restocked` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `mfaPendingSecret` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `mfaPendingExpiresAt` timestamp;
--> statement-breakpoint
-- The old application did not keep cumulative refund amounts. Conservatively
-- close already-refunded orders to new refunds/restocks until reconciled.
UPDATE orders SET refundedAmount = total + COALESCE(giftCardDiscount,0) + COALESCE(storeCreditApplied,0), restocked = true WHERE paymentStatus = 'refunded';
