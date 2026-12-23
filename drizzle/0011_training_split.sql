CREATE TABLE `day_marks` (
	`date` text NOT NULL,
	`set_on` text NOT NULL,
	`training` integer NOT NULL,
	PRIMARY KEY(`date`, `set_on`)
);
--> statement-breakpoint
ALTER TABLE `profile` ADD `training_weekdays` text;--> statement-breakpoint
ALTER TABLE `profile` ADD `training_since` text;