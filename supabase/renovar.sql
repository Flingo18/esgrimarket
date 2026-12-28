-- Esgrimarket · Las publicaciones no vencen, pero se pregunta si siguen en venta.
-- Se puede correr más de una vez.
--
-- TEMPORAL (28/12/2026): hasta que el sitio tenga más movimiento, nada vence.
-- `vencer_publicaciones()`, que corre una vez por día, renueva las activas en
-- vez de pasarlas a 'vencida'. La versión con vencimiento está en el historial
-- de este repositorio (ver `vencer_publicaciones` en los otros .sql). Para
-- volver atrás hay que ponerles además una fecha nueva a las activas.

-- null = nunca se renovó: vale la fecha en que se creó.
alter table public.publicaciones add column if not exists renovada_en timestamptz;

create or replace function public.vencer_publicaciones() returns integer
language plpgsql security definer set search_path to 'public'
as $$
begin
  update publicaciones
     set vence_en = now() + interval '1 year'
   where situacion = 'activa'
     and vence_en < now() + interval '180 days';
  return 0;
end $$;

-- Lo elige quien publica, con una casilla del formulario.
alter table public.publicaciones add column if not exists en_instagram boolean not null default true;
