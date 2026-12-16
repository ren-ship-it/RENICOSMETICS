CREATE TABLE `experiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`status` enum('draft','running','paused','completed') NOT NULL DEFAULT 'draft',
	`variants` json DEFAULT (JSON_ARRAY()),
	`targetMetric` varchar(120),
	`startedAt` timestamp,
	`endedAt` timestamp,
	`winnerVariant` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `experiments_id` PRIMARY KEY(`id`),
	CONSTRAINT `experiments_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `productPriceHistory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productSlug` varchar(120) NOT NULL,
	`productName` varchar(200),
	`oldPrice` varchar(20),
	`newPrice` varchar(20) NOT NULL,
	`oldCompareAtPrice` varchar(20),
	`newCompareAtPrice` varchar(20),
	`changedBy` varchar(254),
	`reason` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `productPriceHistory_id` PRIMARY KEY(`id`)
);
