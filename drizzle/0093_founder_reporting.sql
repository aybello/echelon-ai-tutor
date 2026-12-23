-- Proposed admin-only spend records and independent evidence attestations.
CREATE TABLE `acquisition_spend` (
  `id` int NOT NULL AUTO_INCREMENT,
  `day` varchar(10) NOT NULL,
  `channel` enum('google','meta') NOT NULL,
  `currency` enum('cad','usd') NOT NULL,
  `cents` int NULL,
  `version` int NOT NULL,
  `editedBy` int NOT NULL,
  `editedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `acquisition_spend_day_unique` (`day`, `channel`, `currency`)
) ENGINE=InnoDB;

CREATE TABLE `exam_outcome_reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `outcomeId` int NOT NULL,
  `revision` varchar(64) NOT NULL,
  `decision` enum('verified','withdrawn') NOT NULL,
  `reviewedBy` int NOT NULL,
  `reviewedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `outcome_reviews_latest_idx` (`outcomeId`, `id`)
) ENGINE=InnoDB;
