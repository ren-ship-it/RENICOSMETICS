ALTER TABLE `consentRecords` ADD `journeys` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `analyticsEvents` ADD `consentJourneys` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE INDEX `analytics_journey_window` ON `analyticsEvents` (`consentJourneys`, `createdAt`);

--> statement-breakpoint
CREATE INDEX `consent_visitor_policy_latest` ON `consentRecords` (`visitorId`, `policyVersion`, `id`);
