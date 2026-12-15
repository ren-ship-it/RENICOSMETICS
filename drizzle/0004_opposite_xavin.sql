CREATE TABLE `adminActionLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`adminId` int,
	`adminEmail` varchar(254),
	`action` varchar(64) NOT NULL,
	`entity` varchar(64) NOT NULL,
	`entityId` varchar(64),
	`detail` text,
	`ipAddress` varchar(45),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `adminActionLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `businessMemory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`category` varchar(32) NOT NULL DEFAULT 'other',
	`content` text NOT NULL,
	`addedBy` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessMemory_id` PRIMARY KEY(`id`)
);
