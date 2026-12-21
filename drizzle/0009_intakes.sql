CREATE TABLE `intake_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`doses_per_day` integer DEFAULT 1 NOT NULL,
	`water_ml` real,
	`caffeine_mg` real,
	`creatine_g` real,
	`collagen_g` real,
	`vitamin_c_mg` real,
	`vitamin_d_ug` real,
	`food_id` integer,
	`food_grams` real,
	`archived_at` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `intakes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`time` text,
	`item_id` integer,
	`name` text NOT NULL,
	`doses` real DEFAULT 1 NOT NULL,
	`water_ml` real,
	`caffeine_mg` real,
	`creatine_g` real,
	`collagen_g` real,
	`vitamin_c_mg` real,
	`vitamin_d_ug` real,
	`log_entry_id` integer,
	`from_button` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `intake_items`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`log_entry_id`) REFERENCES `log_entries`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `intakes_date_idx` ON `intakes` (`date`);--> statement-breakpoint
CREATE INDEX `intakes_log_entry_idx` ON `intakes` (`log_entry_id`);--> statement-breakpoint
ALTER TABLE `profile` ADD `water_target_ml` real;--> statement-breakpoint
ALTER TABLE `profile` ADD `caffeine_limit_mg` real;