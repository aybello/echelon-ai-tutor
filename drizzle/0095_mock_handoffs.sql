CREATE TABLE `mock_handoffs` (
  `sessionId` varchar(36) NOT NULL,
  `scope` varchar(64) NOT NULL,
  `expiresAt` bigint NOT NULL,
  `savedAt` bigint NOT NULL,
  `receipt` text NOT NULL,
  `progress` text NOT NULL,
  `device` varchar(36),
  PRIMARY KEY (`sessionId`),
  KEY `mock_handoffs_scope_idx` (`scope`, `savedAt`),
  KEY `mock_handoffs_expiry_idx` (`expiresAt`)
) ENGINE=InnoDB;
