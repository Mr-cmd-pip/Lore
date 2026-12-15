-- TEST ONLY: recreates the pieces of Supabase the migration depends on, so migrations can run on plain Postgres (PGlite).
create schema if not exists auth;
create schema if not exists extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
