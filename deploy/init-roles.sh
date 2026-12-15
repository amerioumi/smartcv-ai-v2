#!/bin/sh
# Exécuté une seule fois à la création du volume : deux rôles applicatifs et un rôle de sauvegarde, jamais super-utilisateurs.
# Les mots de passe viennent de l'environnement du conteneur ; à fournir via POSTGRES_OWNER_PASSWORD, POSTGRES_APP_PASSWORD, POSTGRES_BACKUP_PASSWORD.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -d smartcv <<SQL
create role smartcv_owner login nosuperuser nocreatedb nocreaterole nobypassrls password '${POSTGRES_OWNER_PASSWORD}';
create role smartcv_app   login nosuperuser nocreatedb nocreaterole nobypassrls password '${POSTGRES_APP_PASSWORD}';
create role smartcv_backup login nosuperuser nocreatedb nocreaterole bypassrls password '${POSTGRES_BACKUP_PASSWORD}';
grant pg_read_all_data to smartcv_backup;
alter database smartcv owner to smartcv_owner;
revoke all on database smartcv from public;
grant connect on database smartcv to smartcv_app, smartcv_backup;
alter schema public owner to smartcv_owner;
revoke create on schema public from public;
grant usage on schema public to smartcv_app;
alter default privileges for role smartcv_owner in schema public grant select, insert, update, delete on tables to smartcv_app;
alter default privileges for role smartcv_owner in schema public grant usage, select on sequences to smartcv_app;
SQL
