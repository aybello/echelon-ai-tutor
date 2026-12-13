#!/bin/bash
set -u
ROOT="docker exec echmysql mysql -uroot -prootpw -N"
OP="docker exec -i echmysql mysql --force -h127.0.0.1 -uoperator -ppw"

$ROOT -e "SET GLOBAL log_bin_trust_function_creators=1;
          DROP USER IF EXISTS 'operator'@'%';
          CREATE USER 'operator'@'%' IDENTIFIED BY 'pw';
          GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,DROP ON *.* TO 'operator'@'%';
          DROP DATABASE IF EXISTS exp; CREATE DATABASE exp;
          CREATE TABLE exp.dest (id INT PRIMARY KEY AUTO_INCREMENT, v INT);
          CREATE TABLE exp.side (note VARCHAR(64));
          -- A real, active trigger on the destination, created by an admin:
          CREATE TRIGGER exp.hidden_tr AFTER INSERT ON exp.dest FOR EACH ROW INSERT INTO exp.side VALUES ('trigger fired');" 2>&1 | grep -iv warning

echo "############ PART 1: information_schema.TRIGGERS is privilege-filtered ############"
echo "operator has NO TRIGGER privilege. A trigger DOES exist on exp.dest."
echo "--- what root (privileged) sees: ---"
$ROOT -e "SELECT COUNT(*) AS triggers_visible_to_root FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='exp' AND EVENT_OBJECT_TABLE='dest';" 2>&1 | grep -iv warning
echo "--- what the operator session sees (the importer's exact scan shape): ---"
$OP exp 2>&1 <<'SQL' | grep -iv insecure
SELECT COUNT(*) AS triggers_visible_to_operator
  FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='exp' AND EVENT_OBJECT_TABLE='dest';
SQL
echo "--- operator now INSERTs into exp.dest; does the INVISIBLE trigger still fire? ---"
$OP exp 2>&1 <<'SQL' | grep -iv insecure
INSERT INTO exp.dest (v) VALUES (42);
SELECT CONCAT('rows written to side table by the trigger operator could not see = ', COUNT(*)) AS result FROM exp.side;
SQL

echo
echo "############ PART 2: GLOBAL privileges freeze at login; SHOW GRANTS reads fresh ############"
$ROOT -e "GRANT TRIGGER ON *.* TO 'operator'@'%';" 2>&1 | grep -iv warning
OUT=$(mktemp)
$OP exp > "$OUT" 2>&1 <<'SQL' &
SELECT 'A1: operator now reconnected WITH global TRIGGER' AS step;
SELECT COUNT(*) AS triggers_now_visible FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA='exp';
DO SLEEP(4);
SELECT 'A2: after the revoke below, SHOW GRANTS in THIS still-open session:' AS step;
SHOW GRANTS FOR CURRENT_USER();
SELECT CASE WHEN COUNT(*)>0 THEN 'A3: still-open session CAN still CREATE TRIGGER after revoke (login-cached global priv effective)' ELSE '' END AS step FROM (SELECT 1) d;
CREATE TRIGGER exp.after_revoke_tr BEFORE UPDATE ON exp.dest FOR EACH ROW SET @z=1;
SELECT 'A4: CREATE TRIGGER above succeeded in the cached session (no error = frozen-at-login)' AS step;
SQL
APID=$!
sleep 2
$ROOT -e "REVOKE TRIGGER ON *.* FROM 'operator'@'%';" 2>&1 | grep -iv warning
echo ">>> root REVOKEd global TRIGGER at t=2s, during the open session's SLEEP(4)"
wait $APID 2>/dev/null
cat "$OUT"; rm -f "$OUT"
