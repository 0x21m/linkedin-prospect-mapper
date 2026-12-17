-- Cada linha é um documento JSON de uma coleção (projects, profiles, notes, events), como no banco do artefato.
create table if not exists docs (
  col text not null,
  id text not null,
  doc text not null,
  project_id text generated always as (json_extract(doc, '$.project_id')) virtual,
  primary key (col, id)
);
create index if not exists docs_project on docs (col, project_id);

-- Contador de mudanças: o app só relê os dados quando ele muda.
create table if not exists meta (k text primary key, v integer not null);
insert or ignore into meta (k, v) values ('rev', 0);

-- Registro para o "wrangler d1 migrations" saber que esta já foi aplicada.
create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at timestamp default current_timestamp not null);
insert or ignore into d1_migrations (name) values ('0001_docs.sql');
