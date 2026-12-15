CREATE TABLE `customerAddresses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`label` varchar(64) DEFAULT 'Home',
	`firstName` varchar(128),
	`lastName` varchar(128),
	`address` varchar(256) NOT NULL,
	`suburb` varchar(128) NOT NULL,
	`state` varchar(8) NOT NULL,
	`postcode` varchar(10) NOT NULL,
	`phone` varchar(32),
	`isDefault` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customerAddresses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `referralCodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`referrerEmail` varchar(320) NOT NULL,
	`referrerName` varchar(256),
	`code` varchar(40) NOT NULL,
	`stripePromoId` varchar(128),
	`refereeEmail` varchar(320),
	`refereeOrderId` int,
	`referrerRewardCode` varchar(40),
	`referrerRewardStripePromoId` varchar(128),
	`referrerRewardSentAt` timestamp,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `referralCodes_id` PRIMARY KEY(`id`),
	CONSTRAINT `referralCodes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `stockAdjustments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productId` int NOT NULL,
	`productName` varchar(256),
	`productSlug` varchar(128),
	`delta` int NOT NULL,
	`qtyBefore` int NOT NULL,
	`qtyAfter` int NOT NULL,
	`reason` varchar(64) NOT NULL DEFAULT 'manual',
	`adminEmail` varchar(320),
	`orderId` int,
	`orderNumber` varchar(32),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stockAdjustments_id` PRIMARY KEY(`id`)
);
