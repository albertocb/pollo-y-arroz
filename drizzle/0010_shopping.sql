CREATE TABLE `shopping_items` (
	`food_id` integer PRIMARY KEY NOT NULL,
	`added_at` text NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
