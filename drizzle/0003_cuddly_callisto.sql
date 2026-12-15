CREATE TABLE `abandonedCarts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(320) NOT NULL,
	`customerName` varchar(256),
	`items` json,
	`subtotal` decimal(10,2),
	`acceptsMarketing` boolean NOT NULL DEFAULT false,
	`visitorId` varchar(64),
	`recovered` boolean NOT NULL DEFAULT false,
	`remindersSent` int NOT NULL DEFAULT 0,
	`lastReminderAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `abandonedCarts_id` PRIMARY KEY(`id`),
	CONSTRAINT `abandonedCarts_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `aiDecisionLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`decisionType` varchar(48) NOT NULL,
	`subjectType` varchar(32),
	`subjectId` varchar(64),
	`modelId` varchar(64),
	`modelVersion` varchar(32),
	`disclosed` boolean NOT NULL DEFAULT true,
	`humanReviewable` boolean NOT NULL DEFAULT true,
	`inputsSummary` json,
	`output` json,
	`explanation` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `aiDecisionLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `aiProposals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` varchar(32) NOT NULL,
	`summary` varchar(512) NOT NULL,
	`payload` json NOT NULL,
	`status` enum('pending','approved','rejected','applied','failed') NOT NULL DEFAULT 'pending',
	`createdBy` varchar(64),
	`instruction` text,
	`resultNote` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`decidedAt` timestamp,
	CONSTRAINT `aiProposals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `analyticsConfig` (
	`id` int AUTO_INCREMENT NOT NULL,
	`moduleId` varchar(64) NOT NULL,
	`enabled` boolean NOT NULL,
	`updatedBy` varchar(64),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `analyticsConfig_id` PRIMARY KEY(`id`),
	CONSTRAINT `analyticsConfig_moduleId_unique` UNIQUE(`moduleId`)
);
--> statement-breakpoint
CREATE TABLE `analyticsEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`visitorId` varchar(64) NOT NULL,
	`sessionId` varchar(64) NOT NULL,
	`classification` enum('identified','pseudonymised','aggregated') NOT NULL DEFAULT 'pseudonymised',
	`module` varchar(64) NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`path` varchar(512),
	`referrer` varchar(512),
	`productSlug` varchar(128),
	`searchQuery` varchar(256),
	`value` decimal(10,2),
	`quantity` int,
	`durationMs` int,
	`deviceType` varchar(32),
	`browser` varchar(64),
	`os` varchar(64),
	`country` varchar(64),
	`region` varchar(64),
	`ipHash` varchar(64),
	`consentAnalytics` boolean NOT NULL DEFAULT false,
	`consentMarketing` boolean NOT NULL DEFAULT false,
	`consentPersonalisation` boolean NOT NULL DEFAULT false,
	`customerId` int,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `analyticsEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `authAuditLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorType` enum('customer','admin','anonymous') NOT NULL DEFAULT 'customer',
	`actorId` varchar(64),
	`email` varchar(320),
	`event` varchar(48) NOT NULL,
	`success` boolean NOT NULL DEFAULT true,
	`ipHash` varchar(64),
	`userAgent` varchar(512),
	`detail` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `authAuditLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consentRecords` (
	`id` int AUTO_INCREMENT NOT NULL,
	`visitorId` varchar(64) NOT NULL,
	`customerId` int,
	`analytics` boolean NOT NULL DEFAULT false,
	`marketing` boolean NOT NULL DEFAULT false,
	`personalisation` boolean NOT NULL DEFAULT false,
	`policyVersion` varchar(32) NOT NULL,
	`source` varchar(48) NOT NULL DEFAULT 'banner',
	`userAgent` varchar(512),
	`ipHash` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consentRecords_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `customerInsights` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`email` varchar(320),
	`recencyDays` int,
	`frequency` int,
	`monetary` decimal(10,2),
	`rScore` int,
	`fScore` int,
	`mScore` int,
	`segment` varchar(48),
	`churnScore` decimal(5,4),
	`churnRisk` enum('low','medium','high'),
	`ltv` decimal(10,2),
	`predictedNextOrderDays` int,
	`factors` json,
	`modelVersion` varchar(32),
	`computedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customerInsights_id` PRIMARY KEY(`id`),
	CONSTRAINT `customerInsights_customerId_unique` UNIQUE(`customerId`)
);
--> statement-breakpoint
CREATE TABLE `journalPosts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(160) NOT NULL,
	`title` varchar(256) NOT NULL,
	`category` varchar(64),
	`excerpt` text,
	`content` text,
	`image` text,
	`author` varchar(128),
	`readTime` varchar(32),
	`relatedProductSlugs` json,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
	`publishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `journalPosts_id` PRIMARY KEY(`id`),
	CONSTRAINT `journalPosts_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `mediaAssets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`url` text NOT NULL,
	`filename` varchar(256),
	`contentType` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mediaAssets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `passwordResetTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customerId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passwordResetTokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `passwordResetTokens_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productSlug` varchar(128) NOT NULL,
	`customerName` varchar(128) NOT NULL,
	`location` varchar(128),
	`rating` int NOT NULL,
	`title` varchar(200),
	`body` text NOT NULL,
	`verified` boolean NOT NULL DEFAULT false,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stockists` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`type` varchar(128),
	`region` varchar(128),
	`location` varchar(256),
	`url` text,
	`online` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `stockists_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `customers` ADD `passwordHash` varchar(256);--> statement-breakpoint
ALTER TABLE `customers` ADD `emailVerified` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `lastLoginAt` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(256);--> statement-breakpoint
ALTER TABLE `users` ADD `mfaSecret` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `mfaEnabled` boolean DEFAULT false NOT NULL;