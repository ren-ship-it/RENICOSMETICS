CREATE TABLE `marketingConsentLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(254) NOT NULL,
	`allowed` boolean NOT NULL,
	`source` varchar(64) NOT NULL,
	`noticeVersion` varchar(48) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `marketingConsentLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `marketingPreferences` (
	`email` varchar(254) NOT NULL,
	`allowed` boolean NOT NULL DEFAULT false,
	`source` varchar(64) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `marketingPreferences_email` PRIMARY KEY(`email`)
);
--> statement-breakpoint
CREATE TABLE `privacyRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`email` varchar(254) NOT NULL,
	`reason` text,
	`status` enum('received','in_progress','completed','declined') NOT NULL DEFAULT 'received',
	`assignedTo` int,
	`dueAt` timestamp NOT NULL,
	`resolution` text,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `privacyRequests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `privacy_status_due` ON `privacyRequests` (`status`,`dueAt`);