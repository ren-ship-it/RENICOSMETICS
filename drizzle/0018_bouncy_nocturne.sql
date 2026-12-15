CREATE TABLE `brandContext` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brandName` varchar(128) NOT NULL DEFAULT 'Reni Cosmetics',
	`brandTagline` varchar(256),
	`brandMission` text,
	`toneOfVoice` enum('clinical','luxury','approachable','editorial') NOT NULL DEFAULT 'clinical',
	`brandVoiceNotes` text,
	`primaryLanguage` varchar(32) NOT NULL DEFAULT 'Australian English',
	`primaryAudience` text,
	`audienceAgeRange` varchar(64),
	`audienceSkinConcerns` json,
	`productSnapshot` json,
	`productSnapshotUpdatedAt` timestamp,
	`faqSnapshot` json,
	`faqSnapshotUpdatedAt` timestamp,
	`policySnapshot` json,
	`policySnapshotUpdatedAt` timestamp,
	`approvedClaims` text,
	`restrictedLanguage` text,
	`keyIngredients` text,
	`complianceNotes` text,
	`lastFullSyncAt` timestamp,
	`syncStatus` enum('synced','pending','error','partial') NOT NULL DEFAULT 'pending',
	`syncError` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `brandContext_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contextSyncLog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`source` varchar(64) NOT NULL,
	`status` enum('success','partial','error') NOT NULL DEFAULT 'success',
	`recordsUpdated` int NOT NULL DEFAULT 0,
	`conflictsDetected` int NOT NULL DEFAULT 0,
	`conflictDetails` json,
	`errorMessage` text,
	`durationMs` int,
	`triggeredBy` enum('admin','auto_sync','product_update','faq_update','policy_update') NOT NULL DEFAULT 'auto_sync',
	`adminEmail` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `contextSyncLog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contextVersions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brandContextId` int NOT NULL,
	`changedFields` json,
	`snapshot` json NOT NULL,
	`triggeredBy` enum('admin','auto_sync','product_update','faq_update','policy_update') NOT NULL DEFAULT 'admin',
	`adminEmail` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `contextVersions_id` PRIMARY KEY(`id`)
);
