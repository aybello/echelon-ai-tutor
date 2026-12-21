-- Proposed additive operator community tables. Apply before enabling the features.
CREATE TABLE `employer_preferences` (
  `accountKey` varchar(64) NOT NULL,
  `situation` enum('employed','student','seeking','independent','skip') NOT NULL,
  `employer` varchar(120) NULL,
  `region` varchar(5) NULL,
  `employerKey` varchar(64) NULL,
  `teamsInterest` boolean NOT NULL DEFAULT false,
  `ambassador` boolean NOT NULL DEFAULT false,
  `consentedAt` timestamp NULL,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`accountKey`),
  KEY `employer_preferences_group_idx` (`employerKey`)
) ENGINE=InnoDB;

CREATE TABLE `study_crews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ownerKey` varchar(64) NOT NULL,
  `inviteHash` varchar(64) NULL,
  `inviteExpiresAt` bigint NULL,
  `lastEarnedWeek` int NULL,
  `streak` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `study_crew_invite_idx` (`inviteHash`)
) ENGINE=InnoDB;
CREATE TABLE `study_crew_members` (
  `memberKey` varchar(64) NOT NULL,
  `crewId` int NOT NULL,
  `completedWeek` int NULL,
  `joinedAt` bigint NOT NULL,
  PRIMARY KEY (`memberKey`),
  KEY `study_crew_member_idx` (`crewId`)
) ENGINE=InnoDB;

CREATE TABLE `referral_links` (
  `code` varchar(32) NOT NULL,
  `purchaseId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`code`),
  UNIQUE KEY `referral_link_purchase_uidx` (`purchaseId`)
) ENGINE=InnoDB;

CREATE TABLE `referral_claims` (
  `buyerHash` varchar(64) NOT NULL,
  `code` varchar(32) NOT NULL,
  `sessionId` varchar(128) NULL,
  `status` enum('pending','awarded','reversed','ineligible') NOT NULL DEFAULT 'pending',
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`buyerHash`),
  UNIQUE KEY `referral_claim_session_uidx` (`sessionId`),
  KEY `referral_claim_code_idx` (`code`, `status`)
) ENGINE=InnoDB;

CREATE TABLE `referral_verifications` (
  `mailboxHash` varchar(64) NOT NULL,
  `verifier` varchar(64) NOT NULL,
  `attempts` int NOT NULL DEFAULT 0,
  `sentAt` timestamp NOT NULL,
  PRIMARY KEY (`mailboxHash`)
) ENGINE=InnoDB;
