ALTER TABLE `users` MODIFY COLUMN `mfaSecret` varchar(255);--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `mfaPendingSecret` varchar(255);