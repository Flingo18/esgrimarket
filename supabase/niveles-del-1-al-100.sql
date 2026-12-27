-- Esgrimarket · 100 niveles, solo con número. Va después de
-- `niveles-y-actividad.sql` y se puede correr más de una vez.
--
-- Cada uno de los 20 niveles de antes se parte en 5: llegar arriba cuesta casi
-- lo mismo, pero se sube más seguido. Por eso también se mide de a 5 niveles
-- cuánto vale un asalto.
--
-- Los umbrales están repetidos en `src/lib/desafios/tipos.ts` (UMBRALES): se
-- cambian juntos.

begin;

create or replace function public.d_nivel(p_puntos bigint) returns int language sql immutable set search_path = ''
as $$
  select count(*)::int from unnest(array[
    0, 2, 4, 6, 8, 10, 12, 15, 17, 20, 22, 25, 27, 30, 32, 35, 38, 41, 44, 47,
    50, 53, 57, 60, 64, 67, 71, 75, 79, 83, 87, 92, 96, 101, 105, 110, 115, 121, 126, 132,
    137, 143, 149, 156, 162, 168, 175, 182, 189, 196, 203, 210, 217, 225, 232, 239, 246, 254, 261, 269,
    276, 284, 291, 299, 306, 314, 322, 330, 337, 345, 353, 361, 369, 377, 385, 393, 401, 409, 418, 426,
    434, 442, 451, 459, 468, 476, 485, 493, 502, 510, 519, 528, 537, 545, 554, 563, 572, 581, 590, 599
  ]) u
  where u <= greatest(p_puntos, 0);
$$;

alter table public.desafios
  drop constraint if exists desafios_nivel_retador_check,
  drop constraint if exists desafios_nivel_desafiado_check,
  add constraint desafios_nivel_retador_check check (nivel_retador between 1 and 100),
  add constraint desafios_nivel_desafiado_check check (nivel_desafiado between 1 and 100);

-- La división entre enteros descarta el resto: hasta 4 niveles de diferencia,
-- para cualquiera de los dos lados, cuenta como el mismo nivel.
create or replace function public.d_puntos_ganar(p_mio int, p_rival int) returns int language sql immutable set search_path = ''
as $$ select least(6, greatest(1, 3 + (p_rival - p_mio) / 5)); $$;

create or replace function public.d_puntos_perder(p_mio int, p_ganador int) returns int language sql immutable set search_path = ''
as $$ select greatest(-1, least(1, 1 + (p_ganador - p_mio) / 5)); $$;

commit;
