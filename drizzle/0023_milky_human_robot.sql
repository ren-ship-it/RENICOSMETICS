CREATE TABLE `policyPages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(64) NOT NULL,
	`title` varchar(256) NOT NULL,
	`contentHtml` mediumtext NOT NULL,
	`metaTitle` varchar(256),
	`metaDescription` varchar(512),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`updatedBy` varchar(128),
	CONSTRAINT `policyPages_id` PRIMARY KEY(`id`),
	CONSTRAINT `policyPages_slug_unique` UNIQUE(`slug`)
);
