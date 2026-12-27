import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Link from "next/link";

import {
  CalendarioTorneos,
  type TorneoCalendario,
} from "@/components/calendario-torneos";
import { ListaTorneos } from "@/components/lista-torneos";
import { crearClienteServidor } from "@/lib/supabase/server";
import { correccionesPorTorneo } from "@/lib/correcciones-servidor";
import { ARMAS, TODAS_LAS_ARMAS } from "@/lib/taxonomy";
import {
  FEDERACIONES,
  FEDERACION_CORTA,
  categoriasPorFederacion,
  claveMes,
  mesDe,
  type Categoria,
} from "@/lib/torneos";
import { AvisoTorneos } from "@/components/aviso-torneos";
import { ComoFunciona } from "@/components/como-funciona";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return {
  alternates: { canonical: "/torneos" },
  openGraph: { url: "/torneos" },
  title: tx("Calendario de torneos"),
  description:
    tx("Todos los torneos de esgrima de Argentina, con fechas de cierre de inscripción y dónde anotarse."),
};
}

/** Para cortar una consulta cuando el filtro no dejó ningún torneo. */
const SIN_RESULTADOS = "00000000-0000-0000-0000-000000000000";

const COLUMNAS =
  "id, nombre, federacion, organizador_tipo, sala_id, salas(nombre), fecha_inicio, fecha_fin, cierre_inscripcion, lugar, contacto_inscripcion, notas, armas, actualizado_en, torneos_categorias(categorias(nombre))";

// 16 px y no menos: con letra más chica el iPhone hace zoom solo al tocar.
const SELECT = "papel min-h-11 w-full min-w-0 rounded-xl px-3.5 text-base";

export default async function PaginaTorneos({ searchParams }: PageProps<"/torneos">) {
  const tx = await traductor();
  const params = await searchParams;
  const federacion = typeof params.federacion === "string" ? params.federacion : "";
  const categoria = typeof params.categoria === "string" ? params.categoria : "";
  const armaCruda = typeof params.arma === "string" ? params.arma : "";
  const arma = (TODAS_LAS_ARMAS as readonly string[]).includes(armaCruda)
    ? armaCruda
    : "";
  const verPasados = params.pasados === "1";
  const vista = params.vista === "calendario" ? "calendario" : "lista";

  const supabase = await crearClienteServidor();

  const [{ data: categorias }, deLaCategoria] = await Promise.all([
    supabase
      .from("categorias")
      .select("id, federacion, nombre, edad_desde, edad_hasta")
      .eq("activa", true)
      .order("edad_desde", { nullsFirst: false })
      .order("edad_hasta", { nullsFirst: false })
      .order("nombre"),
    // Qué torneos tienen esta categoría, en una consulta aparte.
    //
    // Se podría filtrar con un join embebido, pero PostgREST recorta también
    // las categorías que devuelve: el torneo terminaría mostrando sólo la que
    // se filtró y no las demás en las que compite.
    categoria
      ? supabase
          .from("torneos_categorias")
          .select("torneo_id")
          .eq("categoria_id", categoria)
          .then(({ data }) => (data ?? []).map((f) => f.torneo_id))
      : Promise.resolve(null),
  ]);

  let q = supabase
    .from("torneos")
    .select(COLUMNAS)
    .order("fecha_inicio", { ascending: true, nullsFirst: false });

  if (federacion) q = q.eq("federacion", federacion);
  // `contains` sobre el arreglo: un torneo de florete y espada aparece
  // filtrando por cualquiera de las dos.
  if (arma) q = q.contains("armas", [arma]);
  // Sin torneos en esa categoría el `in` vacío no filtra nada, así que se
  // corta con un id imposible.
  if (deLaCategoria) {
    q = q.in("id", deLaCategoria.length ? deLaCategoria : [SIN_RESULTADOS]);
  }

  // Las federaciones del filtro salen de los datos, no de una lista fija: así
  // agregar una es cargar un torneo y nada más.
  const { data, error } = await q;

  // El embebido llega como torneos_categorias[].categorias. Se aplana acá y
  // no en la vista: si el componente recibiera la forma cruda, `categorias`
  // quedaría siempre vacío y no fallaría nada — el peor tipo de error.
  const todos = (data ?? []).map(({ torneos_categorias, ...t }) => ({
    ...t,
    categorias: (torneos_categorias ?? [])
      .map((tc) => tc.categorias)
      .filter((c): c is { nombre: string } => c !== null),
  }));

  const hoy = new Date().toISOString().slice(0, 10);
  const sinFecha = todos.filter((t) => !t.fecha_inicio);
  const conFecha = todos.filter((t) => t.fecha_inicio);
  const pasados = conFecha.filter((t) => (t.fecha_fin ?? t.fecha_inicio!) < hoy);
  const proximos = conFecha.filter((t) => (t.fecha_fin ?? t.fecha_inicio!) >= hoy);
  const aMostrar = verPasados ? pasados : proximos;

  const porMes = new Map<string, typeof aMostrar>();
  for (const t of aMostrar) {
    const k = claveMes(t.fecha_inicio!);
    porMes.set(k, [...(porMes.get(k) ?? []), t]);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const correcciones = await correccionesPorTorneo(todos, user?.id ?? null);

  /** El mismo listado con un filtro cambiado, conservando los demás. */
  const conFiltro = (extra: string, cambios?: Record<string, string>) => {
    const url = new URLSearchParams();
    const puestos = { federacion, categoria, arma, ...cambios };
    for (const [k, v] of Object.entries(puestos)) if (v) url.set(k, v);
    for (const par of extra.split("&").filter(Boolean)) {
      const [k, v = ""] = par.split("=");
      url.set(k, decodeURIComponent(v));
    }
    const q = url.toString();
    return q ? `/torneos?${q}` : "/torneos";
  };

  // Lo que ya se eligió, para que tocar un arma no lo pierda.
  const estado = [
    vista === "calendario" && "vista=calendario",
    verPasados && "pasados=1",
  ]
    .filter(Boolean)
    .join("&");
  const sinNada = aMostrar.length === 0 && (verPasados || sinFecha.length === 0);

  return (
    <>
      <div className="sobre-album tablero">
        <div className="mx-auto max-w-[88rem] px-4 lg:px-8 pt-4 lg:pt-8 pb-14 grid gap-7 lg:grid-cols-[21rem_1fr] lg:gap-10">
          <div className="lg:self-start lg:[@media(min-height:860px)]:sticky lg:top-24 lg:has-[details[open]]:static">
            <h1 className="text-[2.6rem] sm:text-6xl font-black leading-[0.95] tracking-[-0.03em]">
              {tx("Torneos")}
            </h1>
            <p className="mt-4 text-lg leading-snug max-w-[36ch] text-pretty">
              {tx("Fechas de todas las federaciones, con el cierre de inscripción y dónde anotarse.")}
            </p>
            {/* Quien viaja a competir tiene que enterarse acá, no al pie. */}
            <p className="mt-3 max-w-[44ch]">
              {tx("Las carga la comunidad, no las federaciones: confirmalas antes de viajar o de pagar.")}{" "}
              <a href="#fuentes" className="font-bold underline decoration-2 underline-offset-4">
                {tx("Páginas oficiales")}
              </a>
            </p>

            <div role="group" aria-labelledby="pregunta-arma" className="mt-5">
              <p id="pregunta-arma" className="mb-1.5 font-bold">
                {tx("¿Qué arma tirás?")}
              </p>
              <div className="flex flex-wrap gap-2 lg:gap-1.5">
                {["", ...TODAS_LAS_ARMAS].map((a) => (
                  <Link
                    key={a}
                    href={conFiltro(estado, { arma: a })}
                    scroll={false}
                    aria-current={arma === a ? "true" : undefined}
                    className={`min-h-11 flex items-center rounded-full px-3.5 lg:px-3 font-bold ${
                      arma === a
                        ? "bg-amarillo text-tinta"
                        : "bg-album-hondo text-white hover:bg-white hover:text-tinta"
                    }`}
                  >
                    {a ? tx(ARMAS[a as keyof typeof ARMAS]) : tx("Todas")}
                  </Link>
                ))}
              </div>
            </div>

            <details open={Boolean(federacion || categoria)} className="group mt-2">
              <summary className="min-h-11 inline-flex items-center font-bold cursor-pointer underline decoration-2 underline-offset-4 [&::-webkit-details-marker]:hidden list-none">
                <span className="group-open:hidden">{tx("Más filtros")}</span>
                <span className="hidden group-open:inline">{tx("Menos filtros")}</span>
              </summary>
              <form key={`${federacion}|${categoria}|${arma}`} className="grid gap-2 pt-1">
                {vista === "calendario" && <input type="hidden" name="vista" value={vista} />}
                {verPasados && <input type="hidden" name="pasados" value="1" />}
                {arma && <input type="hidden" name="arma" value={arma} />}
                <select
                  name="federacion"
                  aria-label={tx("Organizador")}
                  defaultValue={federacion}
                  className={SELECT}
                >
                  <option value="">{tx("Todos los organizadores")}</option>
                  {Object.entries(FEDERACIONES).map(([id, nombre]) => (
                    <option key={id} value={id}>{tx(nombre)}</option>
                  ))}
                </select>
                <select
                  name="categoria"
                  aria-label={tx("Categoría")}
                  defaultValue={categoria}
                  className={SELECT}
                >
                  <option value="">{tx("Todas las categorías")}</option>
                  {categoriasPorFederacion((categorias ?? []) as Categoria[]).map(
                    ([fed, grupo]) => (
                      <optgroup
                        key={fed}
                        label={tx(FEDERACION_CORTA[fed] ?? FEDERACIONES[fed as keyof typeof FEDERACIONES] ?? fed)}
                      >
                        {grupo.map((c) => (
                          <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                      </optgroup>
                    ),
                  )}
                </select>
                <button
                  type="submit"
                  className="min-h-11 rounded-xl bg-white text-tinta font-extrabold hover:bg-amarillo"
                >
                  {tx("Aplicar filtros")}
                </button>
              </form>
            </details>

            <p className="mt-2 max-lg:hidden">
              <Link href="/correcciones" className="font-bold underline decoration-2 underline-offset-4">
                {tx("Correcciones propuestas")}
              </Link>
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full bg-album-hondo p-1">
                {(["lista", "calendario"] as const).map((v) => (
                  <Link
                    key={v}
                    href={conFiltro(v === "lista" ? "" : "vista=calendario")}
                    scroll={false}
                    aria-current={vista === v ? "true" : undefined}
                    className={`min-h-11 flex items-center rounded-full px-5 font-bold ${
                      vista === v ? "bg-white text-tinta" : "text-white hover:underline"
                    }`}
                  >
                    {v === "lista" ? tx("Lista") : tx("Calendario")}
                  </Link>
                ))}
              </div>
              {vista === "lista" && (
                <Link
                  href={conFiltro(verPasados ? "" : "pasados=1")}
                  scroll={false}
                  className="min-h-11 flex items-center font-bold underline decoration-2 underline-offset-4"
                >
                  {verPasados
                    ? tx("Ver los próximos")
                    : tx("Ver los que ya pasaron ({0})", pasados.length)}
                </Link>
              )}
            </div>

            {vista === "calendario" ? (
              <div className="papel mt-5 rounded-2xl p-3 sm:p-5">
                <CalendarioTorneos
                  torneos={conFecha as TorneoCalendario[]}
                  correcciones={correcciones}
                />
              </div>
            ) : (
              <>
                {sinNada && (
                  <div className="mt-7">
                    <p className="text-2xl font-extrabold">
                      {error
                        ? tx("No pudimos cargar los torneos")
                        : federacion || arma || categoria
                          ? tx("No hay torneos con lo que elegiste")
                          : tx("No hay torneos cargados")}
                    </p>
                    <p className="mt-1.5 text-lg max-w-[48ch]">
                      {error
                        ? tx("Es un problema nuestro. Volvé a cargar la página en un rato.")
                        : arma &&
                          tx("Ojo: los torneos que todavía no tienen el arma cargada no aparecen al filtrar.")}{" "}
                      {categoria && !error && (
                        <Link
                          href={conFiltro(estado, { categoria: "" })}
                          className="font-bold underline underline-offset-4"
                        >
                          {tx("Ver todas las categorías")}
                        </Link>
                      )}
                    </p>
                  </div>
                )}

                {[...porMes.entries()].map(([k, torneos]) => (
                  <section key={k} className="mt-8 first-of-type:mt-6">
                    <h2 className="text-2xl sm:text-3xl font-black tracking-[-0.02em] first-letter:uppercase">
                      {mesDe(torneos[0].fecha_inicio!, tx)}
                    </h2>
                    <ListaTorneos torneos={torneos} correcciones={correcciones} />
                  </section>
                ))}

                {!verPasados && sinFecha.length > 0 && (
                  <section className="mt-8 first-of-type:mt-6">
                    <h2 className="text-2xl sm:text-3xl font-black tracking-[-0.02em]">
                      {tx("Fecha por confirmar")}
                    </h2>
                    <ListaTorneos torneos={sinFecha} correcciones={correcciones} />
                  </section>
                )}
              </>
            )}

            {/* El hueco del álbum: el torneo que alguien conoce y nadie cargó. */}
            <Link
              href="/torneos/proponer"
              className="figurita mt-6 block rounded-2xl border-[3px] border-dashed border-album-linea bg-album-hondo p-5 text-white"
            >
              <span className="block text-xl font-extrabold leading-tight">
                {tx("¿Sabés de un torneo que no está?")}
              </span>
              <span className="mt-1 block">
                {tx("Lo puede cargar cualquiera. Se publica cuando lo aprueban.")}
              </span>
              <span className="mt-3 block font-bold text-amarillo underline decoration-2 underline-offset-4">
                {tx("Agregar un torneo")}
              </span>
            </Link>
            <p className="mt-5 lg:hidden">
              <Link href="/correcciones" className="font-bold underline decoration-2 underline-offset-4">
                {tx("Correcciones propuestas")}
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div id="fuentes" className="mx-auto max-w-4xl px-4 pt-8 scroll-mt-32">
        <AvisoTorneos />
        <div className="mt-4">
          <ComoFunciona compacto />
        </div>
      </div>
    </>
  );
}
