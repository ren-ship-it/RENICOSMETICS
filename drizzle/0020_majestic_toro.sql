CREATE TABLE `protocolResults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` varchar(128) NOT NULL,
	`productSlug` varchar(128) NOT NULL,
	`productName` varchar(256) NOT NULL,
	`weekNumber` int NOT NULL DEFAULT 1,
	`hydrationRating` int,
	`firmnessRating` int,
	`textureRating` int,
	`brightnessRating` int,
	`overallRating` int,
	`notes` text,
	`photoUrl` varchar(512),
	`consentToShare` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `protocolResults_id` PRIMARY KEY(`id`)
);
