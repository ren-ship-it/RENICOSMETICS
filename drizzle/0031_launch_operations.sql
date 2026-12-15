CREATE TABLE `emailDeliveryEvents` (
	`id` varchar(128) NOT NULL,
	`messageId` varchar(128) NOT NULL,
	`eventType` varchar(48) NOT NULL,
	`recipients` json NOT NULL,
	`occurredAt` timestamp NOT NULL,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `emailDeliveryEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `emailSuppressions` (
	`email` varchar(254) NOT NULL,
	`reason` enum('hard_bounce','complaint') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `emailSuppressions_email` PRIMARY KEY(`email`)
);
--> statement-breakpoint
CREATE TABLE `launchEvidence` (
	`key` varchar(64) NOT NULL,
	`note` text NOT NULL,
	`verifiedBy` int NOT NULL,
	`verifiedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `launchEvidence_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE INDEX `delivery_received` ON `emailDeliveryEvents` (`receivedAt`);