#!/bin/sh

: "${AI_DB_USERNAME:=flower_ai_ro}"
: "${AI_DB_PASSWORD:?AI_DB_PASSWORD is required}"

MYSQL_PWD="${MYSQL_ROOT_PASSWORD}" mysql -uroot -e "CREATE USER IF NOT EXISTS '${AI_DB_USERNAME}'@'%' IDENTIFIED BY '${AI_DB_PASSWORD}'; GRANT SELECT ON flower_shop.* TO '${AI_DB_USERNAME}'@'%'; FLUSH PRIVILEGES;" || exit 1
