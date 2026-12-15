CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`sex` text,
	`birth_date` text,
	`height_cm` real
);
--> statement-breakpoint
CREATE TABLE `weigh_ins` (
	`date` text PRIMARY KEY NOT NULL,
	`kg` real NOT NULL
);
