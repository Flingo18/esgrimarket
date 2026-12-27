import { traductor } from "@/lib/idioma/servidor";
import Link from "next/link";

import { cerrarSesion } from "@/acciones/auth";
import { DesplegableIdioma, SelectorIdioma } from "@/components/idioma";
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
  const tx = await traductor();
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
    <header className="sobre-album sticky top-0 z-40 bg-album text-white">
      {/* En el celular van dos renglones: las secciones no entran al lado del
          logo y empujaban toda la página más ancha que la pantalla. */}
      <div className="mx-auto max-w-[88rem] px-4 lg:px-8 flex flex-wrap sm:flex-nowrap items-center gap-x-2 sm:gap-x-4">
        <Link
          href="/"
          className="h-14 sm:h-[4.5rem] flex items-center gap-2 font-extrabold tracking-tight text-xl max-[359px]:text-lg sm:text-2xl shrink-0"
        >
          <Logo className="size-7 sm:size-8 max-[359px]:hidden" />
          Esgrimarket
        </Link>

        <nav
          aria-label={tx("Secciones")}
          className="order-last sm:order-none -mx-4 px-2.5 sm:mx-0 sm:px-0 w-[calc(100%-1rem)] sm:w-auto sm:flex-1 min-w-0 pb-2 sm:pb-0 h-12 sm:h-[4.5rem] flex items-center gap-0.5 overflow-x-auto overflow-y-hidden whitespace-nowrap"
        >
          {/* El logo ya lleva al inicio, pero eso hay que saberlo. Un enlace
              que dice a dónde va no obliga a adivinar. */}
          <EnlaceSeccion href="/">{tx("Comprar")}</EnlaceSeccion>
          <EnlaceSeccion href="/torneos">{tx("Torneos")}</EnlaceSeccion>
          <EnlaceSeccion href="/mapa">{tx("Mapa")}</EnlaceSeccion>
          <EnlaceSeccion href="/desafios">{tx("Desafíos")}</EnlaceSeccion>

          <div className="hidden sm:block flex-1" />

          {user && (
            <>
              <EnlaceSeccion href="/busquedas" className="hidden sm:flex">
                {tx("Busco")}
              </EnlaceSeccion>
              <EnlaceSeccion href="/mis-publicaciones" className="hidden sm:flex">
                {tx("Mis publicaciones")}
              </EnlaceSeccion>
              <EnlaceSeccion href="/correcciones" className="hidden sm:flex">
                {tx("Correcciones")}
                {pendientes > 0 && (
                  <span className="ml-1 rounded-full bg-amarillo text-tinta font-bold text-xs px-1.5">
                    {pendientes}
                  </span>
                )}
              </EnlaceSeccion>
              <EnlaceSeccion href="/cuenta">{tx("Mi cuenta")}</EnlaceSeccion>
              {esAdmin && <EnlaceSeccion href="/admin">{tx("Admin")}</EnlaceSeccion>}
            </>
          )}
        </nav>

        {/* En el celular va al final del menú: arriba no entra. */}
        <div className="order-last -mr-2 ml-auto pb-2 sm:hidden">
          <DesplegableIdioma />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
          <div className="hidden sm:block">
            <SelectorIdioma />
          </div>
          {user ? (
            <>
              <Link
                href="/publicar"
                className="min-h-11 flex items-center rounded-full px-5 max-[359px]:px-4 bg-amarillo text-tinta font-extrabold hover:bg-white"
              >
                {tx("Vender")}
              </Link>
              <form action={cerrarSesion}>
                <button
                  type="submit"
                  className="min-h-11 text-[0.95rem] font-medium hover:underline underline-offset-4"
                >
                  {tx("Salir")}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/ingresar"
                className="min-h-11 flex items-center text-[0.95rem] font-medium hover:underline underline-offset-4"
              >
                {tx("Ingresar")}
              </Link>
              {/* A la vista también sin cuenta: si sólo aparece después de
                  entrar, quien tiene algo para vender no se entera de que
                  acá se puede. */}
              <Link
                href="/publicar"
                className="min-h-11 flex items-center rounded-full px-5 max-[359px]:px-4 bg-amarillo text-tinta font-extrabold hover:bg-white"
              >
                {tx("Vender")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
