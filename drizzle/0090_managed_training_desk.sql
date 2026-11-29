-- Proposed standalone additive migration. Apply only after explicit deployment approval.
-- FREE-first coordination records only: no billing, course, seat or certificate alterations.
CREATE TABLE `managed_desk_accounts` (
  `orgId` int NOT NULL,
  `serviceOwnerUserId` int NULL,
  `serviceOwnerEmail` varchar(320) NULL,
  `state` varchar(24) NOT NULL,
  `scope` json NULL,
  `scopeConfirmedAt` datetime(3) NULL,
  `scopeConfirmedByEmail` varchar(320) NULL,
  `version` int NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`orgId`), KEY `managed_desk_accounts_owner_idx` (`serviceOwnerUserId`)
) ENGINE=InnoDB;
CREATE TABLE `managed_desk_plans` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `memberId` int NOT NULL,
  `courseKey` varchar(64) NOT NULL,
  `goal` text NOT NULL,
  `plannedWork` text NOT NULL,
  `weeklyMinutes` int NOT NULL,
  `targetDate` datetime(3) NULL,
  `nextReviewAt` datetime(3) NOT NULL,
  `status` varchar(24) NOT NULL,
  `notes` text NOT NULL,
  `version` int NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`), KEY `managed_desk_plans_org_idx` (`orgId`, `memberId`)
) ENGINE=InnoDB;
CREATE TABLE `managed_desk_tasks` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `title` varchar(500) NOT NULL,
  `ownerEmail` varchar(320) NOT NULL,
  `dueAt` datetime(3) NOT NULL,
  `status` varchar(24) NOT NULL,
  `notes` text NOT NULL,
  `sourceType` varchar(24) NOT NULL,
  `sourceId` varchar(36) NULL,
  `version` int NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`), KEY `managed_desk_tasks_org_due_idx` (`orgId`, `dueAt`)
) ENGINE=InnoDB;
CREATE TABLE `managed_desk_briefs` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `period` varchar(7) NOT NULL,
  `body` text NOT NULL,
  `sourceSnapshot` json NOT NULL,
  `generatedAt` datetime(3) NOT NULL,
  `status` varchar(24) NOT NULL,
  `version` int NOT NULL,
  `publishedAt` datetime(3) NULL,
  `approvedByEmail` varchar(320) NULL,
  `createdAt` datetime(3) NOT NULL,
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `managed_desk_briefs_org_period_unique` (`orgId`, `period`)
) ENGINE=InnoDB;
CREATE TABLE `managed_desk_revisions` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `entityType` varchar(24) NOT NULL,
  `entityId` varchar(36) NOT NULL,
  `version` int NOT NULL,
  `actorEmail` varchar(320) NOT NULL,
  `action` varchar(40) NOT NULL,
  `snapshot` json NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `managed_desk_revision_unique` (`orgId`, `entityType`, `entityId`, `version`)
) ENGINE=InnoDB;
CREATE TABLE `managed_desk_feedback` (
  `id` varchar(36) NOT NULL,
  `orgId` int NOT NULL,
  `actorEmail` varchar(320) NOT NULL,
  `rating` int NOT NULL,
  `comment` text NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`), KEY `managed_desk_feedback_org_idx` (`orgId`)
) ENGINE=InnoDB;
