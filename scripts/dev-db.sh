#!/usr/bin/env bash
# Start the disposable loopback MariaDB used for synthetic-data verification (idempotent).
S=${SCRATCH:-/tmp/claude-0/s/030563289101/scratchpad}
mariadb -uroot -h127.0.0.1 -P3399 -e "select 1" >/dev/null 2>&1 && { echo "db already up"; exit 0; }
(nohup mariadbd --user=root --datadir=$S/mysql-data --bind-address=127.0.0.1 --port=3399 --socket=$S/my.sock --pid-file=$S/my.pid --skip-name-resolve > $S/mysqld.log 2>&1 &)
for i in $(seq 1 30); do mariadb -uroot -h127.0.0.1 -P3399 -e "select 1" >/dev/null 2>&1 && { echo "db up"; exit 0; }; sleep 1; done; echo "db failed"; tail -5 $S/mysqld.log; exit 1
