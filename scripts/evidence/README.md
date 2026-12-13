# Importer guard-fix evidence (MySQL 8.4)

Reproducible experiments backing `scripts/all-banks-activation-release.GUARD-FIX.md`.
Run against a throwaway MySQL 8.4 container (production is 8.4.11; verified on 8.4.13):

    docker run -d --name echmysql -e MYSQL_ROOT_PASSWORD=rootpw mysql:8.4
    # wait for: docker exec echmysql mysqladmin ping -uroot -prootpw --silent
    bash scripts/evidence/exp1-privilege-false-zero.sh
    bash scripts/evidence/exp2-trigger-rollback-by-engine.sh

- **exp1** — information_schema.TRIGGERS is privilege-filtered (a session without TRIGGER
  sees zero rows while the trigger still fires), and GLOBAL privileges are frozen at login
  while SHOW GRANTS reads fresh account state. Shows why matching reads do NOT close the
  trigger-visibility race.
- **exp2** — a trigger's write to an InnoDB table rolls back with the transaction; its
  write to a MyISAM table survives the rollback. Justifies the full-schema InnoDB
  engine-inventory backstop.

These are diagnostic only. They do not touch production and create only a local `exp`/`exp2`
database inside the disposable container.
