ALTER TABLE `contactMessages` ADD `requestId` varchar(64);--> statement-breakpoint
ALTER TABLE `contactMessages` ADD `notificationStatus` varchar(16) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
-- Enquiries saved before this migration were already handled by the previous flow; mark them 'unknown' so no retry job re-notifies the owner about history.
UPDATE `contactMessages` SET `notificationStatus` = 'unknown';--> statement-breakpoint
ALTER TABLE `contactMessages` ADD `notificationAttempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `contactMessages` ADD `notificationError` varchar(255);--> statement-breakpoint
ALTER TABLE `contactMessages` ADD `notifiedAt` timestamp;--> statement-breakpoint
ALTER TABLE `contactMessages` ADD CONSTRAINT `contactMessages_requestId_unique` UNIQUE(`requestId`);