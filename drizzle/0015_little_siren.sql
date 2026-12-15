CREATE TABLE `giftCards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`initialBalance` decimal(10,2) NOT NULL,
	`currentBalance` decimal(10,2) NOT NULL,
	`currency` varchar(8) NOT NULL DEFAULT 'AUD',
	`purchasedByCustomerId` int,
	`recipientEmail` varchar(320),
	`recipientName` varchar(256),
	`message` text,
	`status` enum('active','redeemed','expired','cancelled') NOT NULL DEFAULT 'active',
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `giftCards_id` PRIMARY KEY(`id`),
	CONSTRAINT `giftCards_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `loyaltyTransactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`type` enum('earn_purchase','earn_review','earn_referral','earn_birthday','earn_signup','redeem','expire','admin_adjust') NOT NULL,
	`points` int NOT NULL,
	`description` varchar(512),
	`orderId` int,
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `loyaltyTransactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `productQuestions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productSlug` varchar(128) NOT NULL,
	`customerName` varchar(128) NOT NULL,
	`customerEmail` varchar(320),
	`question` text NOT NULL,
	`answer` text,
	`answeredAt` timestamp,
	`answeredBy` varchar(128),
	`status` enum('pending','published','rejected') NOT NULL DEFAULT 'pending',
	`helpful` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `productQuestions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `returnRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderNumber` varchar(64) NOT NULL,
	`customerEmail` varchar(320) NOT NULL,
	`customerName` varchar(256),
	`reason` enum('damaged','wrong_item','not_as_described','changed_mind','allergic_reaction','other') NOT NULL,
	`details` text,
	`resolution` enum('refund','exchange','store_credit') NOT NULL DEFAULT 'refund',
	`status` enum('pending','approved','rejected','completed') NOT NULL DEFAULT 'pending',
	`adminNotes` text,
	`refundAmount` decimal(10,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `returnRequests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviewPhotos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reviewId` int NOT NULL,
	`url` text NOT NULL,
	`s3Key` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviewPhotos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `storeCredit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`reason` varchar(512),
	`orderId` int,
	`returnRequestId` int,
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `storeCredit_id` PRIMARY KEY(`id`)
);
