-- Esgrimarket · Ranking de salas. Va después de `desafios.sql` y se puede
-- correr más de una vez.
--
-- Suma los mismos puntos que el ranking de esgrimistas, pero solo los de
-- asaltos entre dos salas distintas. Si los dos son de la misma sala, o a
-- alguno le falta la sala, ese asalto no cuenta acá.

begin;

-- La sala de cada uno al aceptar el desafío: si después se cambia de club o se
-- da de baja, los puntos quedan en la sala por la que tiró.
alter table public.desafios
  add column if not exists sala_retador_id uuid references public.salas (id) on delete set null,
  add column if not exists sala_desafiado_id uuid references public.salas (id) on delete set null;

create or replace function public.d_anotar_salas() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.sala_retador_id := (select sala_id from public.competidores where id = new.retador_id);
  new.sala_desafiado_id := (select sala_id from public.competidores where id = new.desafiado_id);
  return new;
end; $$;

drop trigger if exists trg_desafio_anotar_salas on public.desafios;
create trigger trg_desafio_anotar_salas before update of estado on public.desafios
  for each row when (old.estado = 'pendiente' and new.estado = 'aceptado')
  execute function public.d_anotar_salas();

-- Los que ya estaban aceptados antes de este cambio: la sala que tienen hoy.
update public.desafios d set sala_retador_id = r.sala_id, sala_desafiado_id = s.sala_id
from public.competidores r, public.competidores s
where r.id = d.retador_id and s.id = d.desafiado_id
  and d.estado in ('aceptado', 'informado', 'disputa', 'confirmado')
  and d.sala_retador_id is null and d.sala_desafiado_id is null;

-- Público, como `ranking_publico`: solo salas del mapa y totales, sin nombres.
create or replace function public.ranking_salas(p_arma text default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with asaltos as (
    select m.*, case when m.competidor_id = d.retador_id then d.sala_retador_id else d.sala_desafiado_id end as sala_id
    from public.desafio_movimientos m join public.desafios d on d.id = m.desafio_id
    where (p_arma is null or m.arma = p_arma)
      and d.sala_retador_id <> d.sala_desafiado_id
      -- Una sala propuesta no cuenta para ninguno de los dos hasta aprobarse.
      and public.d_sala(d.sala_retador_id) is not null and public.d_sala(d.sala_desafiado_id) is not null
  ), suma as (
    select a.sala_id, greatest(sum(a.puntos), 0)::int as puntos,
      count(*) filter (where a.gano)::int as ganados, count(*)::int as asaltos,
      count(distinct a.competidor_id)::int as esgrimistas
    from asaltos a join public.competidores c on c.id = a.competidor_id
    -- Lo de un suspendido no suma; lo de quien se dio de baja, sí.
    where not c.suspendido and (c.user_id is null or public.autor_activo(c.user_id))
    group by a.sala_id
  ), filas as (
    select s.sala_id as id, public.d_sala(s.sala_id) as nombre, s.puntos, s.ganados, s.asaltos, s.esgrimistas,
      rank() over (order by s.puntos desc, s.ganados desc) as posicion,
      exists (select 1 from public.competidores c
        where c.user_id = auth.uid() and c.baja_en is null and c.sala_id = s.sala_id) as mia
    from suma s
  )
  select coalesce(jsonb_agg(to_jsonb(f) order by f.posicion, f.nombre), '[]'::jsonb) from filas f;
$$;

revoke execute on function public.d_anotar_salas() from public, anon, authenticated, service_role;
revoke execute on function public.ranking_salas(text) from public, anon, authenticated, service_role;
grant execute on function public.ranking_salas(text) to anon, authenticated;

commit;
