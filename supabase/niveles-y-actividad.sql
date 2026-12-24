-- Esgrimarket · 20 niveles y pérdida de puntos por semana sin tirar. Va después
-- de `ranking-de-salas.sql` y se puede correr más de una vez.
--
-- Los umbrales y la fecha de inicio están repetidos en
-- `src/lib/desafios/tipos.ts` (UMBRALES e INICIO_SEMANAL): se cambian juntos.

begin;

-- Los 10 primeros niveles piden lo mismo que antes.
create or replace function public.d_nivel(p_puntos bigint) returns int language sql immutable set search_path = ''
as $$
  select count(*)::int from unnest(array[0, 10, 22, 35, 50, 67, 87, 110, 137, 168,
    203, 239, 276, 314, 353, 393, 434, 476, 519, 563]) u
  where u <= greatest(p_puntos, 0);
$$;

alter table public.desafios
  drop constraint if exists desafios_nivel_retador_check,
  drop constraint if exists desafios_nivel_desafiado_check,
  add constraint desafios_nivel_retador_check check (nivel_retador between 1 and 20),
  add constraint desafios_nivel_desafiado_check check (nivel_desafiado between 1 and 20);

-- El primer lunes que se cuenta. Las semanas anteriores no restan.
create or replace function public.d_inicio_semanal() returns date language sql immutable set search_path = ''
as $$ select date '2027-02-01'; $$;

-- Cada semana entera (lunes a domingo) sin ningún asalto confirmado resta 1
-- punto en cada arma en la que ya tiró. Un asalto de cualquier arma alcanza
-- para mantenerlas todas. No se guarda nada: se calcula al leer, así que si un
-- asalto se confirma tarde, su semana deja de restar sola.
create or replace view public.desafio_inactividad with (security_invoker = true) as
select a.competidor_id, a.arma, s.lunes::date + 6 as fecha
from (
  select competidor_id, arma, date_trunc('week', min(fecha_asalto)::timestamp) as primera
  from public.desafio_movimientos group by competidor_id, arma
) a
cross join lateral generate_series(
  greatest(a.primera + interval '7 days', public.d_inicio_semanal()::timestamp),
  date_trunc('week', public.d_hoy()::timestamp) - interval '7 days',
  interval '7 days'
) as s(lunes)
where not exists (
  select 1 from public.desafio_movimientos m
  where m.competidor_id = a.competidor_id
    and m.fecha_asalto between s.lunes::date and s.lunes::date + 6
);
revoke all on public.desafio_inactividad from anon, authenticated;

-- Suma en orden sin bajar nunca de 0: el total menos el punto más bajo.
create or replace view public.desafio_marcadores with (security_invoker = true) as
select competidor_id, arma,
  (sum(puntos) - least(0, min(acum)))::int as puntos,
  count(*) filter (where gano)::int as ganados,
  count(*) filter (where not gano)::int as perdidos,
  sum(toques)::int as toques
from (
  select m.*, sum(puntos) over (
    partition by competidor_id, arma order by fecha_asalto, confirmado_en, desafio_id
  ) as acum
  from (
    select desafio_id, arma, fecha_asalto, confirmado_en, competidor_id, gano, toques::int, puntos
    from public.desafio_movimientos
    union all
    select null, arma, fecha, null, competidor_id, null, 0, -1 from public.desafio_inactividad
  ) m
) x
group by competidor_id, arma;

revoke execute on function public.d_inicio_semanal() from public, anon, authenticated, service_role;

commit;
