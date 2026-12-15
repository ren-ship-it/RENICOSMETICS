CREATE TABLE `protocolMemberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`customerEmail` varchar(320) NOT NULL,
	`tier` enum('protocol','advanced','clinical') NOT NULL DEFAULT 'protocol',
	`cumulativeSpend` decimal(10,2) NOT NULL DEFAULT '0',
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	`upgradedAt` timestamp,
	`tierNotifiedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `protocolMemberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `protocolMemberships_customerId_unique` UNIQUE(`customerId`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `giftCardCode` varchar(32);--> statement-breakpoint
ALTER TABLE `orders` ADD `giftCardDiscount` decimal(10,2) DEFAULT '0';--> statement-breakpoint
ALTER TABLE `orders` ADD `storeCreditApplied` decimal(10,2) DEFAULT '0';