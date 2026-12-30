CREATE TABLE `study_save_receipts` (
  `operationId` varchar(36) NOT NULL,
  `payloadHash` varchar(64) NOT NULL,
  `resultJson` text,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`operationId`)
) ENGINE=InnoDB;
