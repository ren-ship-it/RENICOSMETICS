ALTER TABLE `products` ADD `status` enum('live','coming_soon','out_of_stock') DEFAULT 'live' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `bundlePrice` decimal(10,2);--> statement-breakpoint
ALTER TABLE `products` ADD `bundleDescription` varchar(512);--> statement-breakpoint
ALTER TABLE `products` ADD `tags` json;