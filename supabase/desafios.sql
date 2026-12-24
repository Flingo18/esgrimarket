-- Esgrimarket · Desafíos: esgrimistas de cualquier sala se registran, se
-- desafían y suben en un ranking.
--
-- Usa lo que ya existe: la cuenta (auth.users), el teléfono de `perfiles`,
-- las `salas` del mapa y `es_admin()`.
--
-- Diseño de seguridad: ninguna tabla se abre por RLS.
-- Todo entra y sale por funciones que chequean de quién es cada cosa y arman
-- a mano los campos permitidos.
--
-- Menores: la cuenta es SIEMPRE de un adulto. Un menor existe solo si su
-- madre, padre o tutor lo registró y aprobó (`aprobado_en`, exigido por un
-- CHECK). Los desafíos los contesta el adulto, el teléfono que se comparte
-- es el del adulto, y nadie ajeno ve el apellido del menor.

-- ── Tablas ──────────────────────────────────────────────────────────────────

create table public.competidores (
  id uuid primary key default gen_random_uuid(),
  -- null solo si la cuenta se borró: el historial del rival no se pierde.
  user_id uuid references auth.users (id) on delete set null,
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  apellido text not null check (length(apellido) <= 60),
  -- Nombre de la madre, padre o tutor que lo registró y aprobó.
  adulto_nombre text check (length(trim(adulto_nombre)) between 2 and 120),
  fecha_nacimiento date check (fecha_nacimiento > date '1900-01-01'),
  -- true = es un menor registrado por su madre, padre o tutor.
  a_cargo boolean not null default false,
  aprobado_por uuid references auth.users (id) on delete set null,
  aprobado_en timestamptz,
  armas text[] not null check (armas <@ array['florete', 'espada', 'sable']::text[]),
  sala_id uuid references public.salas (id) on delete set null,
  suspendido boolean not null default false,
  baja_en timestamptz,
  creado_en timestamptz not null default now(),
  -- Sin aprobación del adulto no hay menor.
  check (not a_cargo or baja_en is not null or (aprobado_en is not null and adulto_nombre is not null)),
  check (baja_en is not null or (fecha_nacimiento is not null and cardinality(armas) > 0))
);
create index competidores_user_idx on public.competidores (user_id);
create index competidores_sala_idx on public.competidores (sala_id);
-- Un adulto se registra a sí mismo una sola vez.
create unique index competidores_uno_mismo_uidx
  on public.competidores (user_id) where not a_cargo and baja_en is null;

create table public.desafios (
  id uuid primary key default gen_random_uuid(),
  arma text not null check (arma in ('florete', 'espada', 'sable')),
  retador_id uuid not null references public.competidores (id),
  desafiado_id uuid not null references public.competidores (id),
  estado text not null default 'pendiente' check (estado in (
    'pendiente', 'aceptado', 'informado', 'disputa', 'confirmado',
    'rechazado', 'vencido', 'cancelado', 'anulado'
  )),
  -- Niveles al momento de desafiar: con esos se calculan los puntos.
  nivel_retador smallint not null check (nivel_retador between 1 and 10),
  nivel_desafiado smallint not null check (nivel_desafiado between 1 and 10),
  creado_en timestamptz not null default now(),
  aceptado_en timestamptz,
  -- Hasta cuándo se puede contestar (pendiente), tirar (aceptado) o
  -- confirmar (informado).
  vence_en timestamptz not null,
  -- Resultado
  ganador text check (ganador in ('retador', 'desafiado')),
  toques_retador smallint check (toques_retador between 0 and 15),
  toques_desafiado smallint check (toques_desafiado between 0 and 15),
  motivo text check (motivo in ('toques', 'tiempo', 'prioridad', 'tarjeta_negra', 'abandono')),
  registro text[] not null default '{}' check (cardinality(registro) <= 200),
  fecha_asalto date,
  informado_por uuid references public.competidores (id),
  confirmado_en timestamptz,
  puntos_retador smallint not null default 0,
  puntos_desafiado smallint not null default 0,
  check (retador_id <> desafiado_id),
  check (estado not in ('informado', 'disputa', 'confirmado')
    or (ganador is not null and toques_retador is not null and toques_desafiado is not null
        and motivo is not null and fecha_asalto is not null)),
  check (estado <> 'confirmado' or confirmado_en is not null)
);
create index desafios_retador_idx on public.desafios (retador_id, estado);
create index desafios_desafiado_idx on public.desafios (desafiado_id, estado);
create index desafios_vence_idx on public.desafios (vence_en)
  where estado in ('pendiente', 'aceptado', 'informado');
-- Entre dos personas, un solo desafío abierto por vez (de cualquier lado).
create unique index desafios_un_abierto_uidx
  on public.desafios (least(retador_id, desafiado_id), greatest(retador_id, desafiado_id))
  where estado in ('pendiente', 'aceptado', 'informado', 'disputa');

create table public.desafio_resenas (
  desafio_id uuid not null references public.desafios (id) on delete cascade,
  autor_id uuid not null references public.competidores (id),
  sobre_id uuid not null references public.competidores (id),
  estrellas smallint not null check (estrellas between 1 and 5),
  etiquetas text[] not null default '{}' check (
    etiquetas <@ array['puntual', 'respetuoso', 'buen_nivel', 'conoce_reglamento', 'buena_onda']::text[]
  ),
  creado_en timestamptz not null default now(),
  primary key (desafio_id, autor_id)
);
create index desafio_resenas_sobre_idx on public.desafio_resenas (sobre_id);

-- Reportar también bloquea: los dos dejan de verse y de poder desafiarse.
create table public.desafio_reportes (
  autor_id uuid not null references public.competidores (id),
  sobre_id uuid not null references public.competidores (id),
  motivo text not null check (motivo in ('trato', 'datos_falsos', 'resultado_falso', 'contacto_indebido', 'otro')),
  creado_en timestamptz not null default now(),
  resuelto_en timestamptz,
  primary key (autor_id, sobre_id),
  check (autor_id <> sobre_id)
);
create index desafio_reportes_sobre_idx on public.desafio_reportes (sobre_id);

alter table public.competidores enable row level security;
alter table public.desafios enable row level security;
alter table public.desafio_resenas enable row level security;
alter table public.desafio_reportes enable row level security;
revoke all on public.competidores, public.desafios, public.desafio_resenas, public.desafio_reportes
  from anon, authenticated;

-- ── Reglas puras ────────────────────────────────────────────────────────────
create function public.d_hoy() returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date; $$;

create function public.d_edad(p_nac date) returns int language sql stable set search_path = ''
as $$ select extract(year from age(public.d_hoy(), p_nac))::int; $$;

-- 0 a 4 = sub 11, 13, 15, 17 y 20; 5 = mayores (20 a 39); 6 = masters (40+).
create function public.d_categoria(p_nac date) returns int language sql stable set search_path = ''
as $$
  select case
    when e < 11 then 0 when e < 13 then 1 when e < 15 then 2 when e < 17 then 3
    when e < 20 then 4 when e < 40 then 5 else 6 end
  from (select public.d_edad(p_nac) as e) x;
$$;

-- Hasta mayores: a la propia categoría o hacia arriba, nunca hacia abajo.
-- A un master solo lo desafía otro master; un master puede desafiar a mayores.
create function public.d_puede_desafiar(p_retador int, p_desafiado int) returns boolean
language sql immutable set search_path = ''
as $$
  select case when p_retador = 6 then p_desafiado in (5, 6)
              else p_desafiado between p_retador and 5 end;
$$;

-- Las mismas reglas de puntos que la app de la sala.
create function public.d_nivel(p_puntos bigint) returns int language sql immutable set search_path = ''
as $$
  select count(*)::int from unnest(array[0, 10, 22, 35, 50, 67, 87, 110, 137, 168]) u
  where u <= greatest(p_puntos, 0);
$$;

create function public.d_puntos_ganar(p_mio int, p_rival int) returns int language sql immutable set search_path = ''
as $$ select case when p_rival - p_mio >= 3 then 6 when p_rival - p_mio <= -2 then 1 else 3 + p_rival - p_mio end; $$;

create function public.d_puntos_perder(p_mio int, p_ganador int) returns int language sql immutable set search_path = ''
as $$ select case when p_ganador >= p_mio then 1 when p_ganador - p_mio = -1 then 0 else -1 end; $$;

create function public.d_sin_acentos(p text) returns text language sql immutable set search_path = ''
as $$ select translate(lower(p), 'áéíóúüñ', 'aeiouun'); $$;

-- ── Puntos ──────────────────────────────────────────────────────────────────
-- Una fila por asalto confirmado y por esgrimista. Contra el mismo rival
-- suman puntos los 2 primeros asaltos del mes; los demás valen 0.
create view public.desafio_movimientos with (security_invoker = true) as
with v as (
  select d.*, row_number() over (
    partition by least(retador_id, desafiado_id), greatest(retador_id, desafiado_id), date_trunc('month', fecha_asalto)
    order by fecha_asalto, confirmado_en, id
  ) <= 2 as suma
  from public.desafios d where estado = 'confirmado'
)
select id as desafio_id, arma, fecha_asalto, confirmado_en, suma, retador_id as competidor_id,
  ganador = 'retador' as gano, toques_retador as toques, case when suma then puntos_retador else 0 end as puntos
from v
union all
select id, arma, fecha_asalto, confirmado_en, suma, desafiado_id,
  ganador = 'desafiado', toques_desafiado, case when suma then puntos_desafiado else 0 end
from v;

-- Suma en orden sin bajar nunca de 0: el total menos el punto más bajo.
create view public.desafio_marcadores with (security_invoker = true) as
select competidor_id, arma,
  (sum(puntos) - least(0, min(acum)))::int as puntos,
  count(*) filter (where gano)::int as ganados,
  count(*) filter (where not gano)::int as perdidos,
  sum(toques)::int as toques
from (
  select m.*, sum(puntos) over (
    partition by competidor_id, arma order by fecha_asalto, confirmado_en, desafio_id
  ) as acum
  from public.desafio_movimientos m
) x
group by competidor_id, arma;

revoke all on public.desafio_movimientos, public.desafio_marcadores from anon, authenticated;

create function public.d_nivel_de(p_competidor uuid, p_arma text) returns int
language sql stable security definer set search_path = ''
as $$
  select public.d_nivel(coalesce((
    select puntos from public.desafio_marcadores where competidor_id = p_competidor and arma = p_arma
  ), 0));
$$;

-- ── Ayudas internas (nadie las llama desde afuera) ──────────────────────────

-- Cómo lo ve cualquiera: de un menor, nombre e inicial. null = dado de baja.
create function public.d_nombre(c public.competidores) returns text
language sql stable set search_path = ''
as $$
  select case
    when c.baja_en is not null then null
    when c.a_cargo or public.d_edad(c.fecha_nacimiento) < 18
      then trim(split_part(trim(c.nombre), ' ', 1) || ' ' || upper(left(trim(c.apellido), 1)) || '.')
    else trim(c.nombre || ' ' || c.apellido) end;
$$;

create function public.d_sala(p_id uuid) returns text
language sql stable security definer set search_path = ''
as $$ select nombre from public.salas where id = p_id and activa and situacion = 'aprobada'; $$;

-- Puede jugar: ni de baja, ni suspendido acá, ni con la cuenta suspendida.
create function public.d_activo(c public.competidores) returns boolean
language sql stable security definer set search_path = ''
as $$ select c.baja_en is null and not c.suspendido and c.user_id is not null and public.autor_activo(c.user_id); $$;

-- El competidor, si es de quien llama y está activo.
create function public.d_mio(p_id uuid) returns public.competidores
language plpgsql stable security definer set search_path = ''
as $$
declare v public.competidores;
begin
  select * into v from public.competidores
  where id = p_id and user_id = auth.uid() and baja_en is null;
  if v.id is null then
    raise exception 'No tenés permiso para hacer esto' using errcode = '42501';
  end if;
  if not public.d_activo(v) then
    raise exception 'Esta cuenta está suspendida' using errcode = 'P0001';
  end if;
  return v;
end; $$;

create function public.d_bloqueados(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.desafio_reportes
    where (autor_id = a and sobre_id = b) or (autor_id = b and sobre_id = a));
$$;

-- Pone al día los vencimientos (no hay nada que pierda puntos por vencer).
create function public.d_vencer() returns void
language sql security definer set search_path = ''
as $$
  update public.desafios set estado = case when estado = 'informado' then 'disputa' else 'vencido' end
  where estado in ('pendiente', 'aceptado', 'informado') and vence_en < now();
$$;

create function public.d_validar_resultado(p_ganador text, p_tr int, p_td int, p_motivo text) returns void
language plpgsql immutable set search_path = ''
as $$
declare g int := case when p_ganador = 'retador' then p_tr else p_td end;
        p int := case when p_ganador = 'retador' then p_td else p_tr end;
begin
  if p_ganador is null or p_ganador not in ('retador', 'desafiado') or p_tr is null or p_td is null
     or p_tr not between 0 and 15 or p_td not between 0 and 15 or p_motivo is null
     or p_motivo not in ('toques', 'tiempo', 'prioridad', 'tarjeta_negra', 'abandono')
     or (p_motivo = 'toques' and (g <> 15 or p >= 15))
     or (p_motivo = 'tiempo' and g <= p)
     or (p_motivo = 'prioridad' and (g <> p or g = 15)) then
    raise exception 'El tanteo no coincide con quién ganó' using errcode = 'P0001';
  end if;
end; $$;

-- Cierra el asalto y anota los puntos.
create function public.d_confirmar(p_id uuid) returns void
language sql security definer set search_path = ''
as $$
  update public.desafios set
    estado = 'confirmado', confirmado_en = now(),
    puntos_retador = case when ganador = 'retador' then public.d_puntos_ganar(nivel_retador, nivel_desafiado)
                          else public.d_puntos_perder(nivel_retador, nivel_desafiado) end,
    puntos_desafiado = case when ganador = 'desafiado' then public.d_puntos_ganar(nivel_desafiado, nivel_retador)
                            else public.d_puntos_perder(nivel_desafiado, nivel_retador) end
  where id = p_id;
$$;

-- El desafío, bloqueado para escribir, y de qué lado está quien llama.
create function public.d_abrir(p_id uuid, out d public.desafios, out lado text)
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.d_vencer();
  select * into d from public.desafios where id = p_id for update;
  select case when c.id = d.retador_id then 'retador' else 'desafiado' end into lado
  from public.competidores c
  where c.id in (d.retador_id, d.desafiado_id) and c.user_id = auth.uid() and public.d_activo(c);
  if lado is null then
    raise exception 'No tenés permiso para hacer esto' using errcode = '42501';
  end if;
end; $$;

-- ── Lo que ve cualquiera ────────────────────────────────────────────────────
create function public.ranking_publico(p_arma text default null, p_sala uuid default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with suma as (
    select m.competidor_id, sum(m.puntos)::int as puntos, sum(m.ganados)::int as ganados,
      sum(m.perdidos)::int as perdidos, sum(m.toques)::int as toques
    from public.desafio_marcadores m
    where p_arma is null or m.arma = p_arma
    group by m.competidor_id
  ), filas as (
    select c.id, public.d_nombre(c) as nombre, public.d_sala(c.sala_id) as sala, c.armas,
      s.puntos, s.ganados, s.perdidos, s.toques,
      case when p_arma is not null then public.d_nivel(s.puntos) end as nivel,
      rank() over (order by s.puntos desc, s.ganados desc, s.toques desc) as posicion,
      coalesce(c.user_id = auth.uid(), false) as mio
    from suma s join public.competidores c on c.id = s.competidor_id
    where public.d_activo(c) and (p_sala is null or c.sala_id = p_sala)
  )
  select coalesce(jsonb_agg(to_jsonb(f) order by f.posicion, f.nombre), '[]'::jsonb)
  from filas f where f.posicion <= 100 or f.mio;
$$;

-- ── Registro ────────────────────────────────────────────────────────────────

-- Una sala del mapa, o la que propuso esta persona y espera aprobación.
create function public.d_elegir_sala(p_id uuid) returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_id is not null and not exists (select 1 from public.salas where id = p_id
      and ((activa and situacion = 'aprobada') or (propuesta_por = auth.uid() and situacion = 'pendiente'))) then
    raise exception 'Elegí una sala de la lista' using errcode = 'P0001';
  end if;
  return p_id;
end; $$;

-- El teléfono es el de la cuenta: el mismo de las publicaciones.
create function public.d_guardar_telefono(p_e164 text, p_visible text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_e164 is null or p_e164 !~ '^[1-9][0-9]{7,14}$' or coalesce(length(p_visible), 0) not between 6 and 30 then
    raise exception 'Revisá el teléfono' using errcode = 'P0001';
  end if;
  update public.perfiles set telefono_e164 = p_e164, telefono_visible = p_visible where id = auth.uid();
end; $$;

create function public.registrar_competidor(
  p_para_menor boolean, p_nombre text, p_apellido text, p_nacimiento date, p_armas text[],
  p_sala uuid, p_adulto_nombre text, p_telefono text, p_telefono_visible text, p_acepta boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_id uuid; v_edad int;
begin
  if v_uid is null then raise exception 'No tenés permiso para hacer esto' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if not public.autor_activo(v_uid) or exists (select 1 from public.competidores where user_id = v_uid and suspendido) then
    raise exception 'Esta cuenta está suspendida' using errcode = 'P0001';
  end if;
  if p_nacimiento is null or p_nacimiento > public.d_hoy() - interval '4 years' or p_nacimiento < date '1915-01-01' then
    raise exception 'Revisá la fecha de nacimiento' using errcode = 'P0001';
  end if;
  v_edad := public.d_edad(p_nacimiento);
  if not coalesce(p_para_menor, false) and v_edad < 18 then
    raise exception 'Si tenés menos de 18, te tiene que registrar tu madre, padre o tutor con su mail' using errcode = 'P0001';
  end if;
  if p_para_menor and v_edad >= 18 then
    raise exception 'Ya cumplió 18: se tiene que registrar con su propio mail' using errcode = 'P0001';
  end if;
  if p_para_menor and coalesce(length(trim(p_adulto_nombre)), 0) < 2 then
    raise exception 'Falta tu nombre y apellido' using errcode = 'P0001';
  end if;
  if p_acepta is not true then
    raise exception 'Falta la aprobación' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_armas), 0) = 0 then
    raise exception 'Elegí al menos un arma' using errcode = 'P0001';
  end if;
  if not p_para_menor and exists (
    select 1 from public.competidores where user_id = v_uid and not a_cargo and baja_en is null) then
    raise exception 'Ya estás registrado' using errcode = 'P0001';
  end if;
  if (select count(*) from public.competidores where user_id = v_uid and baja_en is null) >= 8 then
    raise exception 'Llegaste al máximo de esgrimistas por cuenta' using errcode = 'P0001';
  end if;

  perform public.d_guardar_telefono(p_telefono, p_telefono_visible);
  if not p_para_menor then
    update public.perfiles set nombre = left(trim(p_nombre) || ' ' || trim(p_apellido), 60)
    where id = v_uid and trim(nombre) = '';
  end if;

  insert into public.competidores (user_id, nombre, apellido, adulto_nombre, fecha_nacimiento, a_cargo, aprobado_por, aprobado_en, armas, sala_id)
  values (v_uid, trim(p_nombre), trim(p_apellido), case when p_para_menor then trim(p_adulto_nombre) end, p_nacimiento, p_para_menor,
    case when p_para_menor then v_uid end, case when p_para_menor then now() end,
    array(select distinct unnest(p_armas) order by 1), public.d_elegir_sala(p_sala))
  returning id into v_id;
  return v_id;
end; $$;

-- Nombre y fecha de nacimiento no se editan: cambiarían la categoría.
create function public.editar_competidor(p_id uuid, p_armas text[], p_sala uuid, p_telefono text, p_telefono_visible text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.competidores := public.d_mio(p_id);
begin
  if coalesce(cardinality(p_armas), 0) = 0 then
    raise exception 'Elegí al menos un arma' using errcode = 'P0001';
  end if;
  update public.competidores set armas = array(select distinct unnest(p_armas) order by 1),
    sala_id = public.d_elegir_sala(p_sala) where id = v.id;
  perform public.d_guardar_telefono(p_telefono, p_telefono_visible);
end; $$;

-- Baja: se borran los datos personales; queda la fila vacía para que el
-- rival no pierda los puntos que ganó.
create function public.baja_competidor(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v public.competidores;
begin
  select * into v from public.competidores where id = p_id and user_id = auth.uid() and baja_en is null for update;
  if v.id is null then raise exception 'No tenés permiso para hacer esto' using errcode = '42501'; end if;
  update public.desafios set estado = 'cancelado'
  where v.id in (retador_id, desafiado_id) and estado in ('pendiente', 'aceptado');
  update public.desafios set estado = 'disputa'
  where v.id in (retador_id, desafiado_id) and estado = 'informado';
  -- Un suspendido sigue suspendido: la baja no le sirve para volver a entrar.
  update public.competidores set baja_en = now(), nombre = '-', apellido = '', adulto_nombre = null, fecha_nacimiento = null, sala_id = null,
    user_id = case when v.suspendido then user_id end
  where id = v.id;
end; $$;

-- Si se borra la cuenta entera (la borre la persona o la administración), es
-- una baja: no quedan ni el nombre ni la fecha de nacimiento.
create function public.d_cuenta_borrada() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.desafios set estado = 'cancelado'
  where new.id in (retador_id, desafiado_id) and estado in ('pendiente', 'aceptado');
  update public.desafios set estado = 'disputa'
  where new.id in (retador_id, desafiado_id) and estado = 'informado';
  new.baja_en := coalesce(old.baja_en, now());
  new.nombre := '-'; new.apellido := ''; new.adulto_nombre := null;
  new.fecha_nacimiento := null; new.sala_id := null;
  return new;
end; $$;
create trigger trg_competidor_cuenta_borrada before update of user_id on public.competidores
  for each row when (old.user_id is not null and new.user_id is null and new.baja_en is null)
  execute function public.d_cuenta_borrada();

-- ── Lo mío ──────────────────────────────────────────────────────────────────
create function public.d_resumen(d public.desafios, p_yo uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', d.id, 'arma', d.arma, 'estado', d.estado, 'vence_en', d.vence_en, 'creado_en', d.creado_en,
    'lado', case when d.retador_id = p_yo then 'retador' else 'desafiado' end,
    'yo_id', p_yo, 'rival_id', r.id, 'rival', public.d_nombre(r), 'rival_sala', public.d_sala(r.sala_id),
    'ganador', d.ganador, 'toques_retador', d.toques_retador, 'toques_desafiado', d.toques_desafiado,
    'motivo', d.motivo, 'fecha_asalto', d.fecha_asalto,
    'informe_mio', d.informado_por = p_yo,
    'puntos', m.puntos, 'suma', m.suma)
  from public.competidores r
  left join public.desafio_movimientos m on m.desafio_id = d.id and m.competidor_id = p_yo
  where r.id = case when d.retador_id = p_yo then d.desafiado_id else d.retador_id end;
$$;

create function public.mis_desafios() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'No tenés permiso para hacer esto' using errcode = '42501'; end if;
  perform public.d_vencer();
  return jsonb_build_object(
    'cuenta', (select jsonb_build_object('telefono', p.telefono_visible, 'telefono_e164', p.telefono_e164,
      'nombre', coalesce((select c.adulto_nombre from public.competidores c where c.user_id = p.id and c.a_cargo and c.baja_en is null
        order by c.creado_en desc limit 1), p.nombre))
      from public.perfiles p where p.id = auth.uid()),
    'competidores', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'nombre', c.nombre, 'apellido', c.apellido, 'fecha_nacimiento', c.fecha_nacimiento,
        'categoria', public.d_categoria(c.fecha_nacimiento), 'a_cargo', c.a_cargo, 'aprobado_en', c.aprobado_en,
        'suspendido', not public.d_activo(c), 'sala_id', c.sala_id, 'sala', cl.nombre, 'sala_pendiente', cl.situacion = 'pendiente',
        'armas', (select jsonb_agg(jsonb_build_object('arma', a, 'puntos', coalesce(m.puntos, 0),
            'nivel', public.d_nivel(coalesce(m.puntos, 0)), 'ganados', coalesce(m.ganados, 0), 'perdidos', coalesce(m.perdidos, 0)) order by a)
          from unnest(c.armas) a left join public.desafio_marcadores m on m.competidor_id = c.id and m.arma = a)
      ) order by c.a_cargo, c.creado_en)
      from public.competidores c left join public.salas cl on cl.id = c.sala_id
      where c.user_id = auth.uid() and c.baja_en is null), '[]'::jsonb),
    'desafios', coalesce((
      select jsonb_agg(x.r order by x.creado_en desc) from (
        select public.d_resumen(d, c.id) as r, d.creado_en
        from public.competidores c join public.desafios d on c.id in (d.retador_id, d.desafiado_id)
        where c.user_id = auth.uid() and c.baja_en is null
        order by (d.estado in ('pendiente', 'aceptado', 'informado', 'disputa')) desc, d.creado_en desc limit 100
      ) x), '[]'::jsonb));
end; $$;

create function public.es_competidor() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.competidores where user_id = auth.uid() and baja_en is null); $$;

-- ── Rivales ─────────────────────────────────────────────────────────────────
-- Solo devuelve a quienes se puede desafiar: por eso un adulto nunca recibe
-- la lista de los menores.
create function public.buscar_rivales(p_yo uuid, p_arma text, p_texto text default null, p_sala uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo); v_nivel int := public.d_nivel_de(p_yo, p_arma);
        v_cat int := public.d_categoria(yo.fecha_nacimiento);
begin
  if p_arma is null or not p_arma = any (yo.armas) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by abs(x.nivel - v_nivel), x.nombre) from (
      select y.*, public.d_puntos_ganar(v_nivel, y.nivel) as si_gano, public.d_puntos_perder(v_nivel, y.nivel) as si_pierdo
      from (
        select c.id, public.d_nombre(c) as nombre, public.d_sala(c.sala_id) as sala,
          public.d_categoria(c.fecha_nacimiento) as categoria, public.d_nivel_de(c.id, p_arma) as nivel,
          exists (select 1 from public.desafios d where d.estado in ('pendiente', 'aceptado', 'informado', 'disputa')
            and least(d.retador_id, d.desafiado_id) = least(c.id, p_yo)
            and greatest(d.retador_id, d.desafiado_id) = greatest(c.id, p_yo)) as abierto
        from public.competidores c
        where c.id <> p_yo and c.user_id is distinct from yo.user_id and public.d_activo(c)
          and p_arma = any (c.armas)
          and public.d_puede_desafiar(v_cat, public.d_categoria(c.fecha_nacimiento))
          and not public.d_bloqueados(c.id, p_yo)
          and (p_sala is null or c.sala_id = p_sala)
      ) y
      where nullif(trim(p_texto), '') is null
        or position(public.d_sin_acentos(trim(p_texto)) in public.d_sin_acentos(y.nombre)) > 0
      order by abs(y.nivel - v_nivel), y.nombre limit 60
    ) x), '[]'::jsonb);
end; $$;

-- Perfil de otro: solo de alguien a quien puedo desafiar o con quien ya
-- tengo un desafío (o propio). Si no, null.
create function public.perfil_competidor(p_yo uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo); c public.competidores;
begin
  select * into c from public.competidores where id = p_id;
  if c.id is null or not public.d_activo(c) then return null; end if;
  if c.user_id is distinct from yo.user_id
     and not exists (select 1 from public.desafios d where least(d.retador_id, d.desafiado_id) = least(c.id, yo.id)
       and greatest(d.retador_id, d.desafiado_id) = greatest(c.id, yo.id))
     and not (public.d_puede_desafiar(public.d_categoria(yo.fecha_nacimiento), public.d_categoria(c.fecha_nacimiento))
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

-- ── El desafío ──────────────────────────────────────────────────────────────
create function public.crear_desafio(p_yo uuid, p_rival uuid, p_arma text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo); r public.competidores; v_id uuid;
begin
  perform public.d_vencer();
  perform pg_advisory_xact_lock(hashtextextended(yo.id::text, 0));
  select * into r from public.competidores where id = p_rival;
  if r.id is null or not public.d_activo(r) or public.d_bloqueados(yo.id, r.id) then
    raise exception 'Esa persona no está disponible para desafíos' using errcode = 'P0001';
  end if;
  if r.user_id = yo.user_id then
    raise exception 'No se puede desafiar a alguien de la misma cuenta' using errcode = 'P0001';
  end if;
  if p_arma is null or not (p_arma = any (yo.armas) and p_arma = any (r.armas)) then
    raise exception 'Solo se desafía con la misma arma' using errcode = 'P0001';
  end if;
  if not public.d_puede_desafiar(public.d_categoria(yo.fecha_nacimiento), public.d_categoria(r.fecha_nacimiento)) then
    raise exception 'Por categoría de edad no podés desafiar a esa persona' using errcode = 'P0001';
  end if;
  if (select count(*) from public.desafios where retador_id = yo.id and estado = 'pendiente') >= 5 then
    raise exception 'Tenés 5 desafíos sin contestar: esperá una respuesta o cancelá uno' using errcode = 'P0001';
  end if;
  -- Quien ya dijo que no, no recibe otro del mismo rival por 30 días.
  if exists (select 1 from public.desafios where retador_id = yo.id and desafiado_id = r.id
             and estado = 'rechazado' and creado_en > now() - interval '30 days') then
    raise exception 'Rechazó un desafío tuyo hace poco: probá más adelante' using errcode = 'P0001';
  end if;
  insert into public.desafios (arma, retador_id, desafiado_id, nivel_retador, nivel_desafiado, vence_en)
  values (p_arma, yo.id, r.id, public.d_nivel_de(yo.id, p_arma), public.d_nivel_de(r.id, p_arma), now() + interval '7 days')
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Ya tienen un desafío abierto entre ustedes' using errcode = 'P0001';
end; $$;

create function public.responder_desafio(p_id uuid, p_acepta boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare v record;
begin
  select * into v from public.d_abrir(p_id);
  if (v.d).estado <> 'pendiente' or v.lado <> 'desafiado' or p_acepta is null then
    raise exception 'Ese desafío ya no se puede contestar' using errcode = 'P0001';
  end if;
  update public.desafios set
    estado = case when p_acepta then 'aceptado' else 'rechazado' end,
    aceptado_en = case when p_acepta then now() end,
    vence_en = case when p_acepta then now() + interval '30 days' else vence_en end
  where id = p_id;
end; $$;

-- El retador se arrepiente antes de la respuesta, o cualquiera después de aceptado.
create function public.cancelar_desafio(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v record;
begin
  select * into v from public.d_abrir(p_id);
  if not ((v.d).estado = 'aceptado' or ((v.d).estado = 'pendiente' and v.lado = 'retador')) then
    raise exception 'Ese desafío ya no se puede cancelar' using errcode = 'P0001';
  end if;
  update public.desafios set estado = 'cancelado' where id = p_id;
end; $$;

create function public.ver_desafio(p_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v record; v_yo uuid; v_rival public.competidores;
begin
  select * into v from public.d_abrir(p_id);
  v_yo := case when v.lado = 'retador' then (v.d).retador_id else (v.d).desafiado_id end;
  select * into v_rival from public.competidores
  where id = case when v.lado = 'retador' then (v.d).desafiado_id else (v.d).retador_id end;
  return public.d_resumen(v.d, v_yo) || jsonb_build_object(
    'yo', (select public.d_nombre(c) from public.competidores c where c.id = v_yo),
    'registro', to_jsonb((v.d).registro),
    'si_gano', case when v.lado = 'retador' then public.d_puntos_ganar((v.d).nivel_retador, (v.d).nivel_desafiado)
                    else public.d_puntos_ganar((v.d).nivel_desafiado, (v.d).nivel_retador) end,
    'si_pierdo', case when v.lado = 'retador' then public.d_puntos_perder((v.d).nivel_retador, (v.d).nivel_desafiado)
                      else public.d_puntos_perder((v.d).nivel_desafiado, (v.d).nivel_retador) end,
    -- El teléfono, solo entre los dos y solo mientras hay algo que coordinar.
    'contacto', case when (v.d).estado in ('aceptado', 'informado') and public.d_activo(v_rival)
                     and not public.d_bloqueados(v_yo, v_rival.id) then (
      select jsonb_build_object('nombre', coalesce(v_rival.adulto_nombre, public.d_nombre(v_rival)),
        'telefono', p.telefono_visible, 'telefono_e164', p.telefono_e164, 'es_responsable', v_rival.a_cargo)
      from public.perfiles p where p.id = v_rival.user_id and p.telefono_e164 is not null) end,
    'resena', (select jsonb_build_object('estrellas', r.estrellas, 'etiquetas', to_jsonb(r.etiquetas))
      from public.desafio_resenas r where r.desafio_id = p_id and r.autor_id = v_yo));
end; $$;

create function public.informar_resultado(
  p_id uuid, p_ganador text, p_toques_retador int, p_toques_desafiado int, p_motivo text, p_registro text[], p_fecha date
) returns void
language plpgsql security definer set search_path = ''
as $$
declare v record;
begin
  select * into v from public.d_abrir(p_id);
  if (v.d).estado <> 'aceptado' then
    raise exception 'Ese desafío no está para cargar el resultado' using errcode = 'P0001';
  end if;
  perform public.d_validar_resultado(p_ganador, p_toques_retador, p_toques_desafiado, p_motivo);
  if p_fecha is null or p_fecha > public.d_hoy()
     or p_fecha < ((v.d).aceptado_en at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha tiene que estar entre el día que se aceptó y hoy' using errcode = 'P0001';
  end if;
  update public.desafios set estado = 'informado', ganador = p_ganador, toques_retador = p_toques_retador,
    toques_desafiado = p_toques_desafiado, motivo = p_motivo, fecha_asalto = p_fecha,
    registro = coalesce(array(select left(x, 160) from unnest(p_registro) with ordinality as u(x, n) where n <= 200 order by n), '{}'),
    informado_por = case when v.lado = 'retador' then (v.d).retador_id else (v.d).desafiado_id end,
    vence_en = now() + interval '7 days'
  where id = p_id;
end; $$;

create function public.responder_resultado(p_id uuid, p_coincide boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare v record;
begin
  select * into v from public.d_abrir(p_id);
  if (v.d).estado <> 'informado' or p_coincide is null
     or (v.d).informado_por = (case when v.lado = 'retador' then (v.d).retador_id else (v.d).desafiado_id end) then
    raise exception 'Lo tiene que confirmar el rival' using errcode = 'P0001';
  end if;
  if p_coincide then perform public.d_confirmar(p_id);
  else update public.desafios set estado = 'disputa' where id = p_id; end if;
end; $$;

create function public.resenar_rival(p_id uuid, p_estrellas int, p_etiquetas text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare v record;
begin
  select * into v from public.d_abrir(p_id);
  if (v.d).estado <> 'confirmado' then
    raise exception 'La reseña se deja cuando el resultado está confirmado' using errcode = 'P0001';
  end if;
  insert into public.desafio_resenas (desafio_id, autor_id, sobre_id, estrellas, etiquetas)
  values (p_id,
    case when v.lado = 'retador' then (v.d).retador_id else (v.d).desafiado_id end,
    case when v.lado = 'retador' then (v.d).desafiado_id else (v.d).retador_id end,
    p_estrellas, coalesce(array(select distinct unnest(p_etiquetas) order by 1), '{}'));
exception when unique_violation then
  raise exception 'Ya dejaste tu reseña' using errcode = 'P0001';
end; $$;

create function public.reportar_competidor(p_yo uuid, p_id uuid, p_motivo text) returns void
language plpgsql security definer set search_path = ''
as $$
declare yo public.competidores := public.d_mio(p_yo);
begin
  -- Se reporta solo a alguien cuyo perfil se puede ver.
  if public.perfil_competidor(p_yo, p_id) is null then
    raise exception 'Esa persona no está disponible para desafíos' using errcode = 'P0001';
  end if;
  insert into public.desafio_reportes (autor_id, sobre_id, motivo) values (yo.id, p_id, p_motivo)
  on conflict (autor_id, sobre_id) do nothing;
  update public.desafios set estado = 'cancelado'
  where least(retador_id, desafiado_id) = least(yo.id, p_id) and greatest(retador_id, desafiado_id) = greatest(yo.id, p_id)
    and estado in ('pendiente', 'aceptado');
end; $$;

-- ── Administración ────────────────────────────────────────────
create function public.d_solo_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'No tenés permiso para hacer esto' using errcode = '42501';
  end if;
end; $$;

create function public.admin_desafios() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.d_solo_admin();
  perform public.d_vencer();
  return jsonb_build_object(
    'totales', jsonb_build_object(
      'esgrimistas', (select count(*) from public.competidores where baja_en is null),
      'menores', (select count(*) from public.competidores where baja_en is null and a_cargo),
      'confirmados', (select count(*) from public.desafios where estado = 'confirmado')),
    'disputas', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'arma', d.arma, 'fecha_asalto', d.fecha_asalto,
        'retador', public.d_nombre(r), 'desafiado', public.d_nombre(s), 'ganador', d.ganador,
        'toques_retador', d.toques_retador, 'toques_desafiado', d.toques_desafiado, 'motivo', d.motivo,
        'informo', case when d.informado_por = d.retador_id then 'retador' else 'desafiado' end,
        'registro', to_jsonb(d.registro)) order by d.creado_en)
      from public.desafios d join public.competidores r on r.id = d.retador_id join public.competidores s on s.id = d.desafiado_id
      where d.estado = 'disputa'), '[]'::jsonb),
    'reportes', coalesce((select jsonb_agg(jsonb_build_object('autor_id', p.autor_id, 'sobre_id', p.sobre_id, 'motivo', p.motivo,
        'creado_en', p.creado_en, 'autor', public.d_nombre(a), 'sobre', public.d_nombre(s), 'suspendido', s.suspendido) order by p.creado_en)
      from public.desafio_reportes p join public.competidores a on a.id = p.autor_id join public.competidores s on s.id = p.sobre_id
      where p.resuelto_en is null), '[]'::jsonb),
    'suspendidos', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', public.d_nombre(c)) order by c.nombre)
      from public.competidores c where c.suspendido and c.baja_en is null), '[]'::jsonb));
end; $$;

create function public.admin_resolver_disputa(p_id uuid, p_ganador text, p_toques_retador int, p_toques_desafiado int, p_motivo text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.d_solo_admin();
  perform 1 from public.desafios where id = p_id and estado = 'disputa' for update;
  if not found then raise exception 'Esa disputa ya está resuelta' using errcode = 'P0001'; end if;
  -- Sin ganador = se anula y no cuenta para nadie.
  if p_ganador is null then
    update public.desafios set estado = 'anulado' where id = p_id;
    return;
  end if;
  perform public.d_validar_resultado(p_ganador, p_toques_retador, p_toques_desafiado, p_motivo);
  update public.desafios set ganador = p_ganador, toques_retador = p_toques_retador,
    toques_desafiado = p_toques_desafiado, motivo = p_motivo where id = p_id;
  perform public.d_confirmar(p_id);
end; $$;

create function public.admin_suspender(p_id uuid, p_suspender boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.d_solo_admin();
  update public.competidores set suspendido = p_suspender where id = p_id;
  if p_suspender then
    update public.desafios set estado = 'cancelado'
    where p_id in (retador_id, desafiado_id) and estado in ('pendiente', 'aceptado');
  end if;
end; $$;

create function public.admin_cerrar_reporte(p_autor uuid, p_sobre uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.d_solo_admin();
  update public.desafio_reportes set resuelto_en = now() where autor_id = p_autor and sobre_id = p_sobre;
end; $$;

-- ── Solo el servidor (service role) ─────────────────────────────────────────

-- A quién avisar por mail de cada lado de un desafío.
create function public.desafio_para_avisar(p_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('arma', d.arma, 'estado', d.estado,
    'retador', jsonb_build_object('nombre', public.d_nombre(r), 'email', pr.email, 'user_id', r.user_id),
    'desafiado', jsonb_build_object('nombre', public.d_nombre(s), 'email', ps.email, 'user_id', s.user_id))
  from public.desafios d
  join public.competidores r on r.id = d.retador_id left join auth.users pr on pr.id = r.user_id
  join public.competidores s on s.id = d.desafiado_id left join auth.users ps on ps.id = s.user_id
  where d.id = p_id;
$$;

-- ── Permisos: cerrado todo y abierto uno por uno ────────────────────────────
do $$
declare f record;
  publicas text[] := array['ranking_publico'];
  con_sesion text[] := array['registrar_competidor', 'editar_competidor', 'baja_competidor', 'mis_desafios', 'es_competidor',
    'buscar_rivales', 'perfil_competidor', 'crear_desafio', 'responder_desafio', 'cancelar_desafio', 'ver_desafio',
    'informar_resultado', 'responder_resultado', 'resenar_rival', 'reportar_competidor',
    'admin_desafios', 'admin_resolver_disputa', 'admin_suspender', 'admin_cerrar_reporte'];
  servidor text[] := array['desafio_para_avisar'];
begin
  for f in
    select p.oid::regprocedure as firma, p.proname::text as nombre from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'd\_%' or p.proname = any (publicas || con_sesion || servidor))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f.firma);
    if f.nombre = any (publicas) then
      execute format('grant execute on function %s to anon, authenticated', f.firma);
    elsif f.nombre = any (con_sesion) then
      execute format('grant execute on function %s to authenticated', f.firma);
    elsif f.nombre = any (servidor) then
      execute format('grant execute on function %s to service_role', f.firma);
    end if;
  end loop;
end; $$;
