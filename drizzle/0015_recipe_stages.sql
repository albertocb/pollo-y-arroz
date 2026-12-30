CREATE TABLE `batch_extras` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`batch_id` integer NOT NULL,
	`food_id` integer,
	`name` text,
	FOREIGN KEY (`batch_id`) REFERENCES `batches`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `recipe_stages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`instructions` text,
	`minutes_min` integer,
	`minutes_max` integer,
	`unattended` integer DEFAULT false NOT NULL,
	`done_when` text,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `recipe_stages_recipe_idx` ON `recipe_stages` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `__new_recipe_ingredients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer NOT NULL,
	`stage_id` integer,
	`food_id` integer,
	`name` text,
	`raw_grams` real,
	`measure` text,
	`format` text,
	`estimated` integer DEFAULT false NOT NULL,
	`optional` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`stage_id`) REFERENCES `recipe_stages`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_recipe_ingredients`("id", "recipe_id", "food_id", "raw_grams") SELECT "id", "recipe_id", "food_id", "raw_grams" FROM `recipe_ingredients`;--> statement-breakpoint
DROP TABLE `recipe_ingredients`;--> statement-breakpoint
ALTER TABLE `__new_recipe_ingredients` RENAME TO `recipe_ingredients`;--> statement-breakpoint
ALTER TABLE `recipes` ADD `kind` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `servings_min` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `servings_max` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `tins` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `tin_cm` real;--> statement-breakpoint
ALTER TABLE `recipes` ADD `oven_c` integer;--> statement-breakpoint
ALTER TABLE `recipes` ADD `oven_fan_c` integer;