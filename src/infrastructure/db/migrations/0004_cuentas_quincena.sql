ALTER TABLE `cuenta` ADD `en_quincena` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `cuenta` SET `en_quincena` = true WHERE `tipo` IN ('QUINCENA', 'EFECTIVO');
