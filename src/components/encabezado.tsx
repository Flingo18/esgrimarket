import Link from "next/link";

import { cerrarSesion } from "@/acciones/auth";
import { EnlaceSeccion } from "@/components/enlace-seccion";
import { Logo } from "@/components/logo";
import { crearClienteServidor } from "@/lib/supabase/server";

/** Correcciones que esta persona todavía puede avalar. */
async function porAvalar(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  usuario: string,
): Promise<number> {
  const { data: abiertas } = await supabase
    .from("correcciones")
    .select("id")
    .eq("situacion", "pendiente")
    .neq("propuesta_por", usuario);

  if (!abiertas?.length) return 0;

  const { data: mios } = await supabase
    .from("correcciones_votos")
    .select("correccion_id")
    .eq("usuario_id", usuario)
    .in("correccion_id", abiertas.map((c) => c.id));

  const yaVotadas = new Set((mios ?? []).map((v) => v.correccion_id));
  return abiertas.filter((c) => !yaVotadas.has(c.id)).length;
}

export async function Encabezado() {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: esAdmin } = user
    ? await supabase.rpc("es_admin")
    : { data: false };

  // El contador es lo que hace que alguien entre a avalar: una cola escondida
  // no la drena nadie. Sólo cuenta lo que esta persona todavía puede avalar,
  // porque un número que no baja cuando hacés algo deja de significar nada.
  const pendientes = user ? await porAvalar(supabase, user.id) : 0;

  return (
    <header className="border-b border-borde sticky top-0 z-40 bg-fondo/90 backdrop-blur">
      {/* En el celular van dos renglones: las secciones no entran al lado del
          logo y empujaban toda la página más ancha que la pantalla. */}
      <div className="mx-auto max-w-6xl px-4 flex flex-wrap sm:flex-nowrap items-center gap-x-4">
        <Link
          href="/"
          className="h-12 sm:h-14 flex items-center gap-2 font-semibold tracking-tight text-lg shrink-0"
        >
          <Logo className="size-7 text-acento" />
          Esgrimarket
        </Link>

        <nav
          aria-label="Secciones"
          className="order-last sm:order-none w-full sm:w-auto sm:flex-1 min-w-0 h-10 sm:h-14 flex gap-4 overflow-x-auto overflow-y-hidden whitespace-nowrap"
        >
          {/* El logo ya lleva al inicio, pero eso hay que saberlo. Un enlace
              que dice a dónde va no obliga a adivinar. */}
          <EnlaceSeccion href="/">Comprar</EnlaceSeccion>
          <EnlaceSeccion href="/torneos">Torneos</EnlaceSeccion>
          <EnlaceSeccion href="/mapa">Mapa</EnlaceSeccion>
          <EnlaceSeccion href="/desafios">Desafíos</EnlaceSeccion>

          <div className="hidden sm:block flex-1" />

          {user && (
            <>
              <EnlaceSeccion href="/busquedas" className="hidden sm:flex">
                Busco
              </EnlaceSeccion>
              <EnlaceSeccion href="/mis-publicaciones" className="hidden sm:flex">
                Mis publicaciones
              </EnlaceSeccion>
              <EnlaceSeccion href="/correcciones" className="hidden sm:flex">
                Correcciones
                {pendientes > 0 && (
                  <span className="ml-1 rounded-full bg-acento text-acento-texto text-xs px-1.5">
                    {pendientes}
                  </span>
                )}
              </EnlaceSeccion>
              <EnlaceSeccion href="/cuenta">Mi cuenta</EnlaceSeccion>
              {esAdmin && <EnlaceSeccion href="/admin">Admin</EnlaceSeccion>}
            </>
          )}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-4">
          {user ? (
            <>
              <Link
                href="/publicar"
                className="text-sm font-medium rounded-lg px-3 py-1.5 bg-acento text-acento-texto hover:opacity-90"
              >
                Publicar
              </Link>
              <form action={cerrarSesion}>
                <button
                  type="submit"
                  className="text-sm text-texto-suave hover:text-texto"
                >
                  Salir
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/ingresar"
              className="text-sm font-medium rounded-lg px-3 py-1.5 bg-acento text-acento-texto hover:opacity-90"
            >
              Ingresar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
