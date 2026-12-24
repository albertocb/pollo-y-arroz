CREATE TABLE `food_allergens` (
	`food_id` integer NOT NULL,
	`allergen` text NOT NULL,
	`presence` text NOT NULL,
	`source` text NOT NULL,
	`checked_on` text NOT NULL,
	PRIMARY KEY(`food_id`, `allergen`),
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_allergens` (
	`allergen` text PRIMARY KEY NOT NULL,
	`traces` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE `profile` ADD `allergies_declared_on` text;