ALTER TABLE `reviews` ADD `productName` varchar(256);--> statement-breakpoint
ALTER TABLE `reviews` ADD `skinType` varchar(64);--> statement-breakpoint
ALTER TABLE `reviews` ADD `weeksUsed` int;--> statement-breakpoint
ALTER TABLE `reviews` ADD `rejectionReason` varchar(512);--> statement-breakpoint
ALTER TABLE `reviews` ADD `approvedAt` timestamp;