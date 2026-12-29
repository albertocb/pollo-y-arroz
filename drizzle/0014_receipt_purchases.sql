CREATE TABLE `handled_purchases` (
	`purchase_id` text PRIMARY KEY NOT NULL,
	`purchased_on` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `product_links` (
	`supermarket_id` text NOT NULL,
	`code` text DEFAULT '' NOT NULL,
	`receipt_name` text NOT NULL,
	`food_id` integer,
	`use` text NOT NULL,
	`linked_on` text NOT NULL,
	PRIMARY KEY(`supermarket_id`, `code`, `receipt_name`),
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `use` text DEFAULT 'cook' NOT NULL;--> statement-breakpoint
ALTER TABLE `shopping_items` ADD `pack_grams` real;