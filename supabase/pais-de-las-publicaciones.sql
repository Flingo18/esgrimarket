-- Esgrimarket · El país de cada publicación y de cada perfil. Se puede correr
-- más de una vez.
--
-- Todo lo publicado hasta ahora está en Argentina: por eso es el valor inicial.
-- En Argentina `zonas` guarda los identificadores de `src/lib/geo.ts`; en otro
-- país, el nombre de la provincia o el estado. `barrio` es el barrio o la ciudad.
-- La lista de países que se ofrecen está en `src/lib/paises.ts`.

begin;

alter table public.publicaciones add column if not exists pais text not null default 'AR';
alter table public.publicaciones drop constraint if exists publicaciones_pais_check;
alter table public.publicaciones add constraint publicaciones_pais_check check (pais ~ '^[A-Z]{2}$');

-- Vacío = la persona todavía no lo eligió.
alter table public.perfiles add column if not exists pais text;
alter table public.perfiles drop constraint if exists perfiles_pais_check;
alter table public.perfiles add constraint perfiles_pais_check check (pais ~ '^[A-Z]{2}$');

-- En los perfiles el permiso de escritura es columna por columna.
grant update (pais) on public.perfiles to authenticated;

commit;
