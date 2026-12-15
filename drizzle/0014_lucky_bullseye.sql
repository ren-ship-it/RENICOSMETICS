CREATE TABLE `recommendationEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventType` enum('view','click','add_to_cart') NOT NULL,
	`blockType` varchar(64) NOT NULL,
	`sourceProductSlug` varchar(128),
	`recommendedProductSlug` varchar(128) NOT NULL,
	`customerId` int,
	`sessionId` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `recommendationEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wishlistItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int,
	`sessionId` varchar(128),
	`productSlug` varchar(128) NOT NULL,
	`productName` varchar(256) NOT NULL,
	`productPrice` decimal(10,2),
	`productImage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wishlistItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `quizResult` json;--> statement-breakpoint
ALTER TABLE `orders` ADD `discountCode` varchar(64);