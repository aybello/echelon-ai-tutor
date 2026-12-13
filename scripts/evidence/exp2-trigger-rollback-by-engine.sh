#!/bin/bash
set -u
R="docker exec -i echmysql mysql -uroot -prootpw -N --force"
$R -e "SET GLOBAL log_bin_trust_function_creators=1;
 DROP DATABASE IF EXISTS exp2; CREATE DATABASE exp2;
 CREATE TABLE exp2.dest        (id INT PRIMARY KEY AUTO_INCREMENT, v INT) ENGINE=InnoDB;
 CREATE TABLE exp2.side_inno   (note VARCHAR(32))                         ENGINE=InnoDB;
 CREATE TABLE exp2.side_myisam (note VARCHAR(32))                         ENGINE=MyISAM;
 CREATE TRIGGER exp2.tr_inno   AFTER INSERT ON exp2.dest FOR EACH ROW INSERT INTO exp2.side_inno   VALUES ('fired');
 CREATE TRIGGER exp2.tr_myi    AFTER INSERT ON exp2.dest FOR EACH ROW INSERT INTO exp2.side_myisam VALUES ('fired');" 2>&1 | grep -iv warning
echo "--- engines in exp2 (all BASE TABLE) ---"
$R -e "SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA='exp2' ORDER BY TABLE_NAME;" 2>&1 | grep -iv warning
echo "--- one transaction: INSERT into dest (fires both triggers) then ROLLBACK ---"
$R exp2 2>&1 <<'SQL' | grep -iv warning
START TRANSACTION;
INSERT INTO exp2.dest (v) VALUES (1);
ROLLBACK;
SELECT 'dest   (InnoDB base, our write)   ' AS tbl, COUNT(*) AS rows_after_rollback FROM exp2.dest
UNION ALL SELECT 'side_inno   (trigger->InnoDB)      ', COUNT(*) FROM exp2.side_inno
UNION ALL SELECT 'side_myisam (trigger->MyISAM)     ', COUNT(*) FROM exp2.side_myisam;
SQL
echo "--- the warning MySQL raises at that INSERT ---"
$R exp2 2>&1 <<'SQL' | grep -iv insecure
START TRANSACTION;
INSERT INTO exp2.dest (v) VALUES (2);
SHOW WARNINGS;
ROLLBACK;
SQL
