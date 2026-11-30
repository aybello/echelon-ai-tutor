-- Proposed standalone additive migration. Apply only after explicit deployment approval.
-- Private product feedback only; no billing, course, seat or entitlement alterations.
CREATE TABLE `product_pulse_responses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userId` int NULL,
  `email` varchar(320) NULL,
  `courseKey` varchar(64) NOT NULL,
  `pagePath` varchar(256) NOT NULL,
  `source` enum('dashboard','quick10','practice') NOT NULL,
  `response` enum('found_what_needed','got_stuck','suggestion') NOT NULL,
  `comment` text NULL,
  `context` enum('learner','manager','manager_learner','unknown') NOT NULL DEFAULT 'unknown',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `product_pulse_response_created_idx` (`response`, `createdAt`),
  KEY `product_pulse_course_created_idx` (`courseKey`, `createdAt`)
) ENGINE=InnoDB;
