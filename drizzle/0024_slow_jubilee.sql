CREATE TABLE IF NOT EXISTS `operationsAlerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fingerprint` varchar(128) NOT NULL,
	`category` enum('orders','inventory','support','returns','system') NOT NULL,
	`severity` enum('critical','high','medium','low') NOT NULL,
	`status` enum('open','acknowledged','resolved') NOT NULL DEFAULT 'open',
	`title` varchar(256) NOT NULL,
	`detail` text NOT NULL,
	`recommendedAction` text NOT NULL,
	`actionHref` varchar(256),
	`acknowledgedAt` timestamp,
	`acknowledgedBy` varchar(256),
	`resolvedAt` timestamp,
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `operationsAlerts_id` PRIMARY KEY(`id`),
	CONSTRAINT `operationsAlerts_fingerprint_unique` UNIQUE(`fingerprint`)
);
