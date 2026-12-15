ALTER TABLE `analyticsEvents` ADD `dedupeKey` varchar(64);--> statement-breakpoint
ALTER TABLE `analyticsEvents` ADD CONSTRAINT `analyticsEvents_dedupeKey_unique` UNIQUE(`dedupeKey`);