ALTER TABLE `batches` ADD `fiber_partial` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `foods` ADD `fiber_known` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `log_entries` ADD `fiber_partial` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Until now an empty fibre field was saved as 0. For the user's own and scanned foods with carbohydrates, a 0 most likely meant "not on the label": mark it as no data. Foods without carbohydrates (meat, fish, eggs, oil) keep their 0.
UPDATE `foods` SET `fiber_known` = false WHERE `generic_key` IS NULL AND `fiber` = 0 AND `carbs` >= 1;--> statement-breakpoint
UPDATE `batches` SET `fiber_partial` = true WHERE `id` IN (SELECT `batch_id` FROM `batch_ingredients` INNER JOIN `foods` ON `foods`.`id` = `batch_ingredients`.`food_id` WHERE `foods`.`fiber_known` = false);--> statement-breakpoint
UPDATE `log_entries` SET `fiber_partial` = true WHERE `food_id` IN (SELECT `id` FROM `foods` WHERE `fiber_known` = false) OR `batch_id` IN (SELECT `id` FROM `batches` WHERE `fiber_partial` = true);
