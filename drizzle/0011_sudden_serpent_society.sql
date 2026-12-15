CREATE TABLE `faqs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`question` varchar(512) NOT NULL,
	`answer` text NOT NULL,
	`category` varchar(128) NOT NULL DEFAULT 'General',
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `faqs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `processedWebhookEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`stripeEventId` varchar(128) NOT NULL,
	`eventType` varchar(128) NOT NULL,
	`processedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `processedWebhookEvents_id` PRIMARY KEY(`id`),
	CONSTRAINT `processedWebhookEvents_stripeEventId_unique` UNIQUE(`stripeEventId`)
);
--> statement-breakpoint
ALTER TABLE `siteSettings` MODIFY COLUMN `value` varchar(2048) NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE `customers` ADD `dateOfBirth` date;--> statement-breakpoint
ALTER TABLE `reviews` ADD `brandReply` text;--> statement-breakpoint
ALTER TABLE `reviews` ADD `brandReplyAt` timestamp;--> statement-breakpoint
ALTER TABLE `reviews` ADD `featuredAt` timestamp;