-- Esgrimarket · Ranking de federaciones y países. Va después de
-- `ranking-de-salas.sql` y `pais-de-las-salas.sql`. Se puede correr más de una vez.
--
-- Cada sala suma los puntos que tiene en el ranking de salas a su federación
-- regional y a su país. La nacional es una por país, así que no se guarda.

begin;

-- La federación regional. null = no se sabe o no está afiliada. La lista está
-- en `src/lib/torneos.ts` (REGIONALES).
alter table public.salas add column if not exists federacion text;
alter table public.salas drop constraint if exists salas_federacion_check;
alter table public.salas add constraint salas_federacion_check check (federacion ~ '^[a-z_]{2,30}$');

-- Público, como `ranking_salas`: solo totales. `p_por` es 'pais' o 'federacion'.
create or replace function public.ranking_grupos(p_por text, p_arma text default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with grupos as (
    select s.id as sala_id, case p_por when 'pais' then s.pais when 'federacion' then s.federacion end as id
    from public.salas s
  ), suma as (
    select g.id, sum(r.puntos)::int as puntos, sum(r.ganados)::int as ganados, count(*)::int as salas
    from jsonb_to_recordset(public.ranking_salas(p_arma)) as r(id uuid, puntos int, ganados int)
    join grupos g on g.sala_id = r.id
    where g.id is not null
    group by g.id
  ), filas as (
    select s.*, rank() over (order by s.puntos desc, s.ganados desc) as posicion,
      exists (select 1 from public.competidores c join grupos g on g.sala_id = c.sala_id
        where c.user_id = auth.uid() and c.baja_en is null and g.id = s.id) as mia
    from suma s
  )
  select coalesce(jsonb_agg(to_jsonb(f) order by f.posicion, f.id), '[]'::jsonb) from filas f;
$$;

revoke execute on function public.ranking_grupos(text, text) from public, anon, authenticated, service_role;
grant execute on function public.ranking_grupos(text, text) to anon, authenticated;

commit;
