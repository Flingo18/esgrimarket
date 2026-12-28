-- Esgrimarket · Mayores ve a los Masters aunque no los pueda desafiar.
-- Se puede correr más de una vez. Va después de `desafios.sql`.
--
-- Antes no aparecían, y parecía que esa persona no estaba anotada. El desafío lo
-- tiene que mandar el Master: `crear_desafio` no cambia.
--
-- Los menores siguen sin aparecerle a un adulto.
create or replace function public.d_puede_ver(p_yo int, p_otro int) returns boolean language sql immutable set search_path = ''
as $$ select public.d_puede_desafiar(p_yo, p_otro) or (p_yo = 5 and p_otro = 6); $$;
revoke all on function public.d_puede_ver(int, int) from public, anon, authenticated;

create or replace function public.buscar_rivales(p_yo uuid, p_arma text, p_texto text default null, p_sala uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo); v_nivel int := public.d_nivel_de(p_yo, p_arma);
        v_cat int := public.d_categoria(yo.fecha_nacimiento);
begin
  if p_arma is null or not p_arma = any (yo.armas) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.puede desc, abs(x.nivel - v_nivel), x.nombre) from (
      select y.*, public.d_puntos_ganar(v_nivel, y.nivel) as si_gano, public.d_puntos_perder(v_nivel, y.nivel) as si_pierdo
      from (
        select c.id, public.d_nombre(c) as nombre, public.d_sala(c.sala_id) as sala,
          public.d_categoria(c.fecha_nacimiento) as categoria, public.d_nivel_de(c.id, p_arma) as nivel,
          public.d_puede_desafiar(v_cat, public.d_categoria(c.fecha_nacimiento)) as puede,
          exists (select 1 from public.desafios d where d.estado in ('pendiente', 'aceptado', 'informado', 'disputa')
            and least(d.retador_id, d.desafiado_id) = least(c.id, p_yo)
            and greatest(d.retador_id, d.desafiado_id) = greatest(c.id, p_yo)) as abierto
        from public.competidores c
        where c.id <> p_yo and c.user_id is distinct from yo.user_id and public.d_activo(c)
          and p_arma = any (c.armas)
          and public.d_puede_ver(v_cat, public.d_categoria(c.fecha_nacimiento))
          and not public.d_bloqueados(c.id, p_yo)
          and (p_sala is null or c.sala_id = p_sala)
      ) y
      where nullif(trim(p_texto), '') is null
        or position(public.d_sin_acentos(trim(p_texto)) in public.d_sin_acentos(y.nombre)) > 0
      order by y.puede desc, abs(y.nivel - v_nivel), y.nombre limit 60
    ) x), '[]'::jsonb);
end; $$;

create or replace function public.perfil_competidor(p_yo uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo); c public.competidores;
begin
  select * into c from public.competidores where id = p_id;
  if c.id is null or not public.d_activo(c) then return null; end if;
  if c.user_id is distinct from yo.user_id
     and not exists (select 1 from public.desafios d where least(d.retador_id, d.desafiado_id) = least(c.id, yo.id)
       and greatest(d.retador_id, d.desafiado_id) = greatest(c.id, yo.id))
     and not (public.d_puede_ver(public.d_categoria(yo.fecha_nacimiento), public.d_categoria(c.fecha_nacimiento))
       and yo.armas && c.armas and not public.d_bloqueados(yo.id, c.id)) then
    return null;
  end if;
  return jsonb_build_object(
    'id', c.id, 'nombre', public.d_nombre(c), 'sala', public.d_sala(c.sala_id),
    'categoria', public.d_categoria(c.fecha_nacimiento), 'propio', c.user_id = yo.user_id,
    'bloqueado', public.d_bloqueados(yo.id, c.id),
    'puedo_desafiar', c.user_id is distinct from yo.user_id and not public.d_bloqueados(yo.id, c.id)
      and public.d_puede_desafiar(public.d_categoria(yo.fecha_nacimiento), public.d_categoria(c.fecha_nacimiento)),
    'armas_en_comun', to_jsonb(array(select unnest(yo.armas) intersect select unnest(c.armas) order by 1)),
    'armas', (select jsonb_agg(jsonb_build_object('arma', a, 'puntos', coalesce(m.puntos, 0),
        'nivel', public.d_nivel(coalesce(m.puntos, 0)), 'ganados', coalesce(m.ganados, 0), 'perdidos', coalesce(m.perdidos, 0)) order by a)
      from unnest(c.armas) a left join public.desafio_marcadores m on m.competidor_id = c.id and m.arma = a),
    'resenas', (select count(*) from public.desafio_resenas where sobre_id = c.id),
    'estrellas', (select round(avg(estrellas), 1) from public.desafio_resenas where sobre_id = c.id),
    'etiquetas', coalesce((select jsonb_object_agg(e, n) from (
        select e, count(*) as n from public.desafio_resenas, unnest(etiquetas) e where sobre_id = c.id group by e) t), '{}'::jsonb));
end; $$;
