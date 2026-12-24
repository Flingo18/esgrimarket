-- Réplica mínima de lo que Supabase ya trae, para correr las migraciones
-- reales dentro de PGlite. Solo para tests: nunca se aplica en Supabase.
--
-- auth.uid() lee el `sub` de `request.jwt.claims`, igual que en Supabase.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Sesiones de Auth (en Supabase, auth.refresh_tokens cuelga de acá en cascada).
create table auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ),
    ''
  )::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Supabase da todos los permisos por defecto sobre tablas y funciones nuevas
-- del esquema public. Las migraciones los recortan; así se prueba eso.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- Lo que los desafíos usan de Esgrimarket, igual que en supabase/schema.sql.
create table public.salas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  barrio text,
  activa boolean not null default true,
  situacion text not null default 'aprobada' check (situacion in ('pendiente', 'aprobada', 'rechazada')),
  propuesta_por uuid references auth.users (id) on delete set null
);
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  telefono_e164 text,
  telefono_visible text,
  sala_id uuid references public.salas (id) on delete set null,
  rol text not null default 'regular' check (rol in ('admin', 'pro', 'regular')),
  rol_hasta timestamptz,
  suspendido boolean not null default false
);
alter table public.salas enable row level security;
alter table public.perfiles enable row level security;
create policy salas_lectura_publica on public.salas for select using (activa and situacion = 'aprobada');
create policy salas_lectura_propia on public.salas for select to authenticated using (auth.uid() = propuesta_por);
create policy perfiles_leer_propio on public.perfiles for select using (auth.uid() = id);
create function public.es_admin() returns boolean language sql security definer stable set search_path = public
as $$ select coalesce((select rol = 'admin' from perfiles where id = auth.uid()), false); $$;
create function public.autor_activo(usuario uuid) returns boolean language sql security definer stable set search_path = public
as $$ select coalesce((select not suspendido from perfiles where id = usuario), true); $$;
create function public.crear_perfil_para_usuario() returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into perfiles (id) values (new.id) on conflict (id) do nothing; return new; end $$;
create trigger trg_nuevo_usuario after insert on auth.users for each row execute function public.crear_perfil_para_usuario();
