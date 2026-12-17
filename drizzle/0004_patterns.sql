CREATE TABLE `pattern_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`meal` text NOT NULL,
	`food_id` integer,
	`batch_id` integer,
	`recipe_id` integer,
	`name` text NOT NULL,
	`grams` real NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`batch_id`) REFERENCES `batches`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `pattern_items_kind_meal_idx` ON `pattern_items` (`kind`,`meal`);--> statement-breakpoint
CREATE TABLE `pattern_slots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`meal` text NOT NULL,
	`time` text NOT NULL,
	`label` text,
	`enabled` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pattern_slots_kind_meal_idx` ON `pattern_slots` (`kind`,`meal`);--> statement-breakpoint
CREATE TABLE `skipped_slots` (
	`date` text NOT NULL,
	`meal` text NOT NULL,
	PRIMARY KEY(`date`, `meal`)
);
