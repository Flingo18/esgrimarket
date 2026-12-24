-- Esgrimarket · El país de cada sala. Se puede correr más de una vez.
--
-- Todas las cargadas hasta ahora son de Argentina: por eso es el valor inicial.
-- La lista de países que se ofrecen está en `src/lib/paises.ts`.

alter table public.salas
  add column if not exists pais text not null default 'AR';

alter table public.salas drop constraint if exists salas_pais_check;
alter table public.salas add constraint salas_pais_check check (pais ~ '^[A-Z]{2}$');
