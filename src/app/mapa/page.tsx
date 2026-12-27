import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { MapaCargador } from "@/components/mapa-cargador";
import type { SalaMapa, ZonaMapa } from "@/components/mapa";
import {
  CATEGORIAS,
  TIPOS_POR_CATEGORIA,
  type Categoria,
} from "@/lib/taxonomy";
import {
  ENCUADRE_TODOS,
  LISTA_PAISES,
  PAISES_SALAS,
  TODOS,
  paisDelMapa,
} from "@/lib/paises";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return {
  alternates: { canonical: "/mapa" },
  openGraph: { url: "/mapa" },
  title: tx("Mapa de salas"),
  description:
    tx("Dónde se practica esgrima en Argentina y en Latinoamérica, y dónde se puede retirar lo que está publicado."),
};
}

export default async function PaginaMapa({
  searchParams,
}: PageProps<"/mapa">) {
  const tx = await traductor();
  const params = await searchParams;
  const ver = params.ver === "productos" ? "productos" : "salas";
  // El valor viene como "categoria" o "categoria:tipo": un solo control da
  // las dos granularidades sin dos desplegables que dependan entre sí.
  const que = typeof params.que === "string" ? params.que : "";
  const [catCruda, tipoCrudo = ""] = que.split(":");
  const categoria = catCruda in CATEGORIAS ? (catCruda as Categoria) : null;
  const tipo =
    categoria && tipoCrudo in TIPOS_POR_CATEGORIA[categoria] ? tipoCrudo : "";

  const pais = paisDelMapa(params.pais, (await headers()).get("x-vercel-ip-country"));
  const nombreDelPais = pais === TODOS ? tx("Latinoamérica") : tx(PAISES_SALAS[pais].nombre);

  const supabase = await crearClienteServidor();

  const [{ data: todasLasSalas }, { data: publicaciones }] = await Promise.all([
    supabase
      .from("salas")
      .select("id, nombre, direccion, barrio, telefono, lat, lng, pais")
      .eq("activa", true)
      .order("nombre"),
    // La RLS ya limita a lo activo, no vencido y con foto.
    //
    // Entra lo que tenga una zona propia O una sala de entrega: lo que se
    // entrega en una sala tiene un punto perfectamente bueno, el de la sala,
    // y antes quedaba fuera del mapa por no traer coordenada propia.
    (() => {
      let q = supabase
        .from("publicaciones")
        .select("id, titulo, categoria, tipo, lat_aprox, lng_aprox, salas(lat, lng)")
        .or("lat_aprox.not.is.null,sala_entrega_id.not.is.null");
      if (categoria) q = q.eq("categoria", categoria);
      if (tipo) q = q.eq("tipo", tipo);
      return q.order("creado_en", { ascending: false });
    })(),
  ]);

  const salas = (todasLasSalas ?? []).filter((s) => pais === TODOS || s.pais === pais);
  const cuantasEn = new Map<string, number>();
  for (const s of todasLasSalas ?? []) cuantasEn.set(s.pais, (cuantasEn.get(s.pais) ?? 0) + 1);

  // Una sala sin coordenada se lista abajo pero no se dibuja: poner una
  // chinche en el centro del partido mandaría gente a un lugar equivocado.
  const conMapa: SalaMapa[] = salas.flatMap(({ lat, lng, ...s }) =>
    lat !== null && lng !== null ? [{ ...s, lat, lng }] : [],
  );

  // Una publicación puede entregarse en más de un lugar: donde está quien
  // vende y, si la eligió, la sala. Se dibujan todos, agrupados por punto,
  // porque veinte círculos en la misma coordenada se ven como uno.
  const porPunto = new Map<string, ZonaMapa>();

  const sumar = (
    lat: number | null,
    lng: number | null,
    p: { id: string; titulo: string },
  ) => {
    if (lat === null || lng === null) return;
    // Cuatro decimales son ~11 m: dos puntos más cerca que eso son el mismo
    // lugar a los efectos de un círculo de 500 m de radio.
    const clave = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const punto = porPunto.get(clave) ?? { id: clave, lat, lng, publicaciones: [] };
    if (!punto.publicaciones.some((x) => x.id === p.id)) {
      punto.publicaciones.push({ id: p.id, titulo: p.titulo });
    }
    porPunto.set(clave, punto);
  };

  for (const p of publicaciones ?? []) {
    const sala = p.salas as { lat: number | null; lng: number | null } | null;
    sumar(p.lat_aprox, p.lng_aprox, p);
    sumar(sala?.lat ?? null, sala?.lng ?? null, p);
  }

  const zonas: ZonaMapa[] = [...porPunto.values()];

  // Los ids que de verdad quedaron dibujados. La consulta deja entrar lo que
  // se entrega en una sala, pero una sala sin coordenada no da punto: esas
  // publicaciones no se pueden mostrar bajo un título que dice "en el mapa".
  const idsDibujadas = new Set(
    zonas.flatMap((z) => z.publicaciones.map((p) => p.id)),
  );
  const cuantasPublicaciones = idsDibujadas.size;
  const enElMapa = (publicaciones ?? []).filter((p) => idsDibujadas.has(p.id));

  // Las correcciones pendientes de cada sala, en una consulta y no una por
  // fila. Las salas no tienen ficha propia como los torneos, así que acá se
  // marca y se vota en /correcciones.
  const admin = crearClienteAdmin();
  const { data: pendientes } = await admin
    .from("correcciones")
    .select("fila_id")
    .eq("tabla", "salas")
    .eq("situacion", "pendiente");

  const correccionesPorSala = new Map<string, number>();
  for (const c of pendientes ?? []) {
    correccionesPorSala.set(c.fila_id, (correccionesPorSala.get(c.fila_id) ?? 0) + 1);
  }

  const enlaceBlanco = "font-bold underline decoration-2 underline-offset-4";

  return (
    <div className="hasta-el-pie sobre-album tablero">
      <div className="mx-auto max-w-[88rem] px-4 lg:px-8 pt-4 lg:pt-8 pb-14">
        <div className="grid gap-6 lg:grid-cols-[21rem_1fr] lg:gap-10">
          <div className="min-w-0">
            <h1 className="text-[2.6rem] sm:text-6xl font-black leading-[0.95] tracking-[-0.03em]">
              {ver === "salas" ? tx("Mapa de salas") : tx("Mapa de productos")}
            </h1>
            <p className="mt-4 text-lg leading-snug max-w-[36ch] text-pretty">
              {ver === "salas"
                ? tx("Dónde se practica esgrima en {0}.", nombreDelPais)
                : tx("Dónde se puede retirar lo que está publicado.")}
            </p>

            {/* Una capa a la vez: con las salas y todas las zonas de entrega
                juntas, el mapa se vuelve ilegible en cuanto haya volumen. */}
            <div className="mt-5 inline-flex rounded-full bg-album-hondo p-1">
              {(
                [
                  ["salas", tx("Salas")],
                  ["productos", tx("Productos")],
                ] as const
              ).map(([v, etiqueta]) => (
                <Link
                  key={v}
                  href={v === "salas" ? "/mapa" : `/mapa?ver=productos${que ? `&que=${encodeURIComponent(que)}` : ""}`}
                  scroll={false}
                  aria-current={ver === v ? "true" : undefined}
                  className={`min-h-11 flex items-center rounded-full px-5 font-bold ${
                    ver === v ? "bg-white text-tinta" : "text-white hover:underline"
                  }`}
                >
                  {etiqueta}
                </Link>
              ))}
            </div>

            {ver === "productos" ? (
              <>
                <form key={que} className="mt-4 flex gap-2">
                  <input type="hidden" name="ver" value="productos" />
                  <select
                    name="que"
                    aria-label={tx("Qué producto")}
                    defaultValue={que}
                    className="papel min-h-11 min-w-0 flex-1 rounded-xl px-3.5 text-base"
                  >
                    <option value="">{tx("Todos los productos")}</option>
                    {(Object.keys(CATEGORIAS) as Categoria[]).map((cat) => (
                      <optgroup key={cat} label={tx(CATEGORIAS[cat])}>
                        <option value={cat}>{tx("Todo de")} {tx(CATEGORIAS[cat]).toLowerCase()}</option>
                        {Object.entries(TIPOS_POR_CATEGORIA[cat]).map(([t, meta]) => (
                          <option key={`${cat}:${t}`} value={`${cat}:${t}`}>
                            {tx(meta.label)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl bg-white text-tinta font-extrabold px-4 hover:bg-amarillo"
                  >
                    {tx("Filtrar")}
                  </button>
                </form>
                <p className="mt-4 max-w-[44ch]">
                  {tx("El círculo es la zona aproximada de entrega, no el domicilio de nadie: el punto viene corrido al azar a 500 metros.")}
                </p>
              </>
            ) : (
              /* El acceso va ANTES de la lista y como botón, no como renglón al
                 pie: tres personas pidieron que les agregaran su sala sin haber
                 visto el enlace que estaba abajo de todo. */
              <div className="mt-4">
                <form key={pais} className="flex gap-2">
                  <select
                    name="pais"
                    aria-label={tx("País")}
                    defaultValue={pais}
                    className="papel min-h-11 min-w-0 flex-1 rounded-xl px-3.5 text-base"
                  >
                    <option value={TODOS}>{tx("Todos los países (")}{todasLasSalas?.length ?? 0})</option>
                    {LISTA_PAISES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {tx(p.nombre)} ({cuantasEn.get(p.id) ?? 0})
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl bg-white text-tinta font-extrabold px-4 hover:bg-amarillo"
                  >
                    {tx("Filtrar")}
                  </button>
                </form>
                <p className="mt-5 max-w-[44ch]">
                  {tx("¿Falta tu club? Cargalo vos: esto lo arma la comunidad, no la administración, que sólo lo revisa y lo publica.")}{" "}
                  <Link href="/como-funciona" className={enlaceBlanco}>
                    {tx("Cómo funciona")}
                  </Link>
                </p>
                <Link
                  href={pais === TODOS ? "/salas/proponer" : `/salas/proponer?pais=${pais}`}
                  className="mt-4 inline-flex min-h-12 items-center rounded-full bg-amarillo px-6 text-lg font-extrabold text-tinta hover:bg-white"
                >
                  {tx("Agregar mi sala")}
                </Link>
              </div>
            )}
          </div>

          {/* Enmarcado en blanco, como la foto de una figurita. */}
          <div className="papel min-w-0 rounded-3xl p-2">
            <MapaCargador
              salas={ver === "salas" ? conMapa : []}
              zonas={ver === "productos" ? zonas : []}
              // Los productos se entregan todos en Argentina.
              encuadre={
                ver === "productos"
                  ? PAISES_SALAS.AR
                  : pais === TODOS
                    ? ENCUADRE_TODOS
                    : PAISES_SALAS[pais]
              }
            />
          </div>
        </div>

        {ver === "salas" ? (
          <section className="mt-12">
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.02em]">
              {salas.length === 0
                ? tx("Todavía no hay salas de {0}", nombreDelPais)
                : pais === TODOS
                  ? tx("Todas las salas")
                  : tx("Salas de {0}", nombreDelPais)}
            </h2>
            {salas.length === 0 && (
              <p className="mt-3 max-w-[60ch] text-lg">
                {tx("Si conocés una, agregala vos y va a ser la primera.")}{" "}
                <Link href={`/mapa?pais=${TODOS}`} className={enlaceBlanco}>
                  {tx("Ver las de todos los países")}
                </Link>
              </p>
            )}
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
              {salas.map((s) => {
                const enMapa = s.lat !== null && s.lng !== null;
                const pendientesDeSala = correccionesPorSala.get(s.id) ?? 0;
                return (
                  <li
                    key={s.id}
                    className={`flex flex-col rounded-2xl p-4 ${
                      enMapa
                        ? "papel"
                        : "border-[3px] border-dashed border-album-linea bg-album-hondo"
                    }`}
                  >
                    <h3 className="text-xl font-extrabold leading-[1.12] text-balance">
                      {s.nombre}
                    </h3>
                    <p className="mt-1.5 text-texto-suave">
                      {/* Hay direcciones cargadas que ya traen el barrio al final. */}
                      {s.barrio && s.direccion?.trim().endsWith(s.barrio)
                        ? s.direccion
                        : [s.direccion, s.barrio].filter(Boolean).join(", ")}
                    </p>
                    {s.telefono && (
                      <a
                        href={`tel:${s.telefono.replace(/\D/g, "")}`}
                        className="mt-1 self-start py-1 font-bold text-enlace"
                      >
                        {s.telefono}
                      </a>
                    )}
                    {pendientesDeSala > 0 && (
                      <Link
                        href="/correcciones"
                        className="mt-1 self-start py-1 font-bold text-enlace underline underline-offset-4"
                      >
                        {pendientesDeSala === 1
                          ? tx("1 corrección propuesta")
                          : tx("{0} correcciones propuestas", pendientesDeSala)}
                      </Link>
                    )}
                    {enMapa ? (
                      <p className="mt-auto flex flex-wrap items-center gap-x-5 pt-2">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-11 inline-flex items-center font-bold text-enlace underline decoration-2 underline-offset-4"
                        >
                          {tx("Cómo llegar")}
                        </a>
                        <Link
                          href={`/salas/${s.id}/corregir`}
                          className="min-h-11 inline-flex items-center text-sm text-texto-suave underline underline-offset-4 hover:text-texto"
                        >
                          {tx("¿Falta un dato o está mal?")}
                        </Link>
                      </p>
                    ) : (
                      /* Es justo el caso donde corregir sirve más: agregarle el
                         punto la pone en el mapa. Por eso es un hueco. */
                      <p className="mt-auto pt-2">
                        {tx("Sin dirección exacta, por eso no está en el mapa.")}{" "}
                        <Link
                          href={`/salas/${s.id}/corregir`}
                          className="inline-block py-1 font-bold text-amarillo underline decoration-2 underline-offset-4"
                        >
                          {tx("¿Sabés dónde queda? Agregalo")}
                        </Link>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : (
          <section className="mt-12">
            {/* Cuenta PUBLICACIONES, no puntos: `zonas` agrupa por coordenada,
                así que usarlo acá decía "2 publicaciones" sobre una lista de
                veintiuna. El título tiene que dar el mismo número que la lista
                que encabeza. */}
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.02em]">
              {cuantasPublicaciones === 0
                ? tx("Sin publicaciones para mostrar")
                : tx("{0} {1} en el mapa", cuantasPublicaciones, cuantasPublicaciones === 1 ? tx("publicación") : tx("publicaciones"))}
            </h2>

            {cuantasPublicaciones === 0 ? (
              <p className="mt-3 max-w-[60ch] text-lg">
                {tx("Puede ser por el filtro, o porque las publicaciones de ese tipo no cargaron zona de entrega.")}{" "}
                <Link href="/mapa?ver=productos" className={enlaceBlanco}>
                  {tx("Ver todas")}
                </Link>
              </p>
            ) : (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {enElMapa.map((p) => (
                  <li key={p.id} className="grid">
                    <Link href={`/p/${p.id}`} className="papel figurita block rounded-2xl p-4">
                      <span className="block text-lg font-extrabold leading-[1.15] text-balance">
                        {p.titulo}
                      </span>
                      <span className="mt-1 block text-texto-suave">
                        {tx(
                          TIPOS_POR_CATEGORIA[p.categoria as Categoria]?.[p.tipo]?.label ??
                            CATEGORIAS[p.categoria as Categoria] ??
                            p.categoria,
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
