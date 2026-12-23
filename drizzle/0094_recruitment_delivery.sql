-- Immutable assignment scope, one row per explicit mail attempt. No candidate addresses or URLs.
CREATE TABLE `recruitment_invitation_delivery` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `assessmentId` varchar(36) NOT NULL,
  `assignmentId` varchar(36) NOT NULL,
  `startedAtMs` bigint NOT NULL,
  `state` enum('pending','accepted','uncertain') NOT NULL,
  PRIMARY KEY (`id`),
  KEY `recruitment_delivery_assessment_idx` (`orgId`, `assessmentId`, `assignmentId`, `startedAtMs`),
  KEY `recruitment_delivery_throttle_idx` (`orgId`, `startedAtMs`)
) ENGINE=InnoDB;
