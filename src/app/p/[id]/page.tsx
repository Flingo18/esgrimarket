import { LARGO_DE_CABLE } from "@/lib/idioma/idioma";
import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TarjetaPublicacion } from "@/components/tarjeta-publicacion";
import { agrupar, mostrarTalle, primeroLoBasico, tituloBase, type Agrupable } from "@/lib/agrupar";
import { contactoPermitido } from "@/lib/contacto-externo";
import {
  convertirPrecio,
  formatearARS,
  formatearUSD,
  leyendaCotizacion,
  obtenerCotizacion,
} from "@/lib/dolar";
import { etiquetaLugar } from "@/lib/ubicacion";
import { jsonLd } from "@/lib/json-ld";
import { listarPublicaciones, listarVariantes, urlFoto } from "@/lib/publicaciones";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  ARMAS,
  EMPUNADURAS,
  ESTADOS,
  MANOS,
  NIVELES_PROTECCION,
  metaTipo,
  type Arma,
  type Categoria,
  type Moneda,
} from "@/lib/taxonomy";

const COLUMNAS =
  "id, autor_id, titulo, descripcion, categoria, tipo, armas_compatibles, es_electrica, " +
  "empunadura, talle, nivel_proteccion, mano, marca, anio, estado, moneda_base, " +
  "monto, unidades, pais, zonas, barrio, situacion, es_oficial, creado_en, contactos, " +
  "url_contacto, fotos(path, orden), salas(nombre, barrio)";

async function traer(id: string) {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("publicaciones")
    .select(COLUMNAS)
    .eq("id", id)
    .single();
  return data as Record<string, unknown> | null;
}

export async function generateMetadata({
  params,
}: PageProps<"/p/[id]">): Promise<Metadata> {
  const tx = await traductor();
  const { id } = await params;
  const p = await traer(id);
  if (!p) return { title: tx("Publicación no encontrada") };

  const fotos = (p.fotos ?? []) as { path: string; orden: number }[];
  const primera = [...fotos].sort((a, b) => a.orden - b.orden)[0];

  // La preview importa más de lo que parece: el crecimiento va a venir de
  // links pegados en grupos de WhatsApp, y sin imagen nadie los abre.
  return {
    title: p.titulo as string,
    description: (p.descripcion as string) || tx("Equipamiento de esgrima en venta."),
    // Cada ficha es su propia página. Sin esto heredaba el canonical del
    // layout y le decía a Google que era una copia del inicio.
    alternates: { canonical: `/p/${id}` },
    openGraph: {
      url: `/p/${id}`,
      title: p.titulo as string,
      description: (p.descripcion as string) || tx("Equipamiento de esgrima en venta."),
      images: primera ? [urlFoto(primera.path)] : [],
      type: "website",
    },
  };
}

function Dato({ nombre, valor }: { nombre: string; valor: React.ReactNode }) {
  if (!valor) return null;
  return (
    <div className="flex justify-between gap-4 py-3 border-b border-borde">
      <dt className="text-texto-suave">{nombre}</dt>
      <dd className="text-right font-medium">{valor}</dd>
    </div>
  );
}

export default async function PaginaPublicacion({
  params,
  searchParams,
}: PageProps<"/p/[id]">) {
  const tx = await traductor();
  const { id } = await params;
  const { error } = await searchParams;
  const [p, cotizacion] = await Promise.all([traer(id), obtenerCotizacion()]);

  if (!p) notFound();

  const propia = p as unknown as Agrupable;
  const armas = (p.armas_compatibles as string[]) ?? [];
  const [variantes, parecidas] = await Promise.all([
    listarVariantes(propia),
    // Con un arma sola se buscan cosas para esa arma; si sirve para las tres,
    // cualquiera combina.
    listarPublicaciones({ arma: armas.length === 1 ? (armas[0] as Arma) : undefined }),
  ]);
  const yaEsta = new Set([id, ...variantes.map((v) => v.id)]);
  const otras = agrupar(primeroLoBasico(parecidas ?? []))
    .filter((g) => !g.some((x) => yaEsta.has(x.id)))
    .slice(0, 4);

  const fotos = [...((p.fotos ?? []) as { path: string; orden: number }[])].sort(
    (a, b) => a.orden - b.orden,
  );
  const meta = metaTipo(p.categoria as Categoria, p.tipo as string);
  const sala = p.salas as { nombre: string; barrio: string | null } | null;
  const vendida = p.situacion !== "activa";

  // Datos estructurados: sin esto Google ve una página cualquiera; con esto
  // puede mostrarla como un producto, con precio y disponibilidad.
  const datosEstructurados = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.titulo,
    description: p.descripcion || tx("{0} en venta.", tx(meta?.label ?? "Equipamiento de esgrima")),
    image: fotos.map((f) => urlFoto(f.path)),
    brand: p.marca ? { "@type": "Brand", name: p.marca } : undefined,
    offers: {
      "@type": "Offer",
      price: p.monto,
      priceCurrency: p.moneda_base,
      availability: vendida
        ? "https://schema.org/SoldOut"
        : "https://schema.org/InStock",
      itemCondition:
        p.estado === "nuevo"
          ? "https://schema.org/NewCondition"
          : "https://schema.org/UsedCondition",
    },
  };

  const precio = convertirPrecio(p.monto as number, p.moneda_base as Moneda, cotizacion);
  const enUSD = precio.monedaBase === "USD";
  const principal = enUSD ? formatearUSD(precio.usd!, tx.region) : formatearARS(precio.ars!, tx.region);
  const equivalente = enUSD
    ? precio.ars !== null && formatearARS(precio.ars, tx.region)
    : precio.usd !== null && formatearUSD(precio.usd, tx.region);

  // Lo que se encarga no se consulta por WhatsApp: va al formulario de
  // pedido, y el botón tiene que decirlo antes de que lo toquen.
  const contacto = contactoPermitido(p.url_contacto as string | null)
    ? tx("Pedir por formulario")
    : tx("Escribir por WhatsApp");

  const [nombre, ...resto] = tituloBase(p.titulo as string).split(" — ");
  // Va en la barra del celular: el precio solo no dice que es el de un talle.
  const eleccion = [
    p.talle && `${meta?.talle === "cable" ? "" : tx("Talle ")}${tx(mostrarTalle(p.talle as string))}`,
    p.mano && p.mano !== "indistinto" && tx(MANOS[p.mano as keyof typeof MANOS]).toLowerCase(),
  ]
    .filter(Boolean)
    .join(" ");
  // Una fila de talles sólo si hay entre qué elegir.
  const hayVariantes = !vendida && variantes.length > 1;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(datosEstructurados) }}
      />

      <div className="sobre-album bg-album text-white">
        <div className="mx-auto max-w-6xl px-4 pt-4 md:pt-8 pb-10 md:pb-14">
          <Link
            href="/"
            className="min-h-11 inline-flex items-center font-bold underline decoration-2 underline-offset-4"
          >
            {tx("Ver todo lo publicado")}
          </Link>

          <div className="mt-2 grid md:grid-cols-[1.1fr_1fr] gap-6 md:gap-12 md:items-start">
            <div className="rounded-3xl bg-figurita text-tinta p-2.5 sm:p-4">
              {fotos.length > 0 ? (
                // Se pasan con el dedo o con las flechas del teclado, sin
                // JavaScript: es un listado que se desliza.
                <div
                  className="flex gap-3 overflow-x-auto snap-x snap-mandatory rounded-2xl"
                  {...(fotos.length > 1 && {
                    tabIndex: 0,
                    role: "region",
                    "aria-label": tx("{0} fotos", fotos.length),
                  })}
                >
                  {fotos.map((f, i) => (
                    <div
                      key={f.path}
                      className="relative aspect-[4/3] md:aspect-square w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-white"
                    >
                      <Image
                        src={urlFoto(f.path)}
                        alt={
                          fotos.length > 1
                            ? tx("{0}, foto {1}", p.titulo as string, i + 1)
                            : (p.titulo as string)
                        }
                        fill
                        loading={i === 0 ? "eager" : "lazy"}
                        sizes="(max-width: 768px) 100vw, 600px"
                        className="object-contain"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="aspect-square rounded-2xl bg-figurita-foto grid place-items-center text-tinta-suave">
                  {tx("Sin fotos")}
                </div>
              )}
              {fotos.length > 1 && (
                <p className="pt-2.5 text-center text-sm text-tinta-suave">
                  {fotos.length} {tx("fotos, deslizá para verlas")}
                </p>
              )}
            </div>

            <div className="md:pt-4">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[0.97] tracking-[-0.03em] text-balance">
                {nombre}
              </h1>
              <p className="mt-3 text-lg">
                {[tx(ESTADOS[p.estado as keyof typeof ESTADOS]), ...resto].join(", ")}
              </p>

              <p className="mt-6 text-4xl font-extrabold tabular-nums">{principal}</p>
              {equivalente && p.pais === "AR" && (
                <p className="mt-1 tabular-nums">
                  ≈ {equivalente}
                  {precio.cotizacion ? ` · ${leyendaCotizacion(precio.cotizacion, tx)}` : ""}
                </p>
              )}

              {hayVariantes && (
                <div className="mt-6">
                  <h2 className="font-bold">{tx("Elegí la tuya")}</h2>
                  <ul className="mt-2.5 flex flex-wrap gap-2">
                    {variantes.map((v) => {
                      const esta = v.id === p.id;
                      const mano =
                        v.mano && v.mano !== "indistinto"
                          ? tx(MANOS[v.mano as keyof typeof MANOS]).toLowerCase()
                          : null;
                      return (
                        <li key={v.id}>
                          <Link
                            href={`/p/${v.id}`}
                            scroll={false}
                            aria-current={esta ? "true" : undefined}
                            className={`min-h-12 flex flex-col justify-center rounded-xl px-4 py-1.5 leading-tight ${
                              esta
                                ? "bg-amarillo text-tinta"
                                : "bg-album-hondo text-white hover:bg-white hover:text-tinta"
                            }`}
                          >
                            <span className="font-extrabold">
                              {[v.talle && tx(mostrarTalle(v.talle)), mano]
                                .filter(Boolean)
                                .join(" ") || tx("Sin talle")}
                            </span>
                            <span className="text-sm tabular-nums">
                              {v.moneda_base === "USD"
                                ? formatearUSD(v.monto, tx.region)
                                : formatearARS(v.monto, tx.region)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {vendida ? (
                <p className="mt-7 rounded-2xl bg-album-hondo px-5 py-4 text-lg font-bold">
                  {tx("Esta publicación ya no está disponible.")}
                </p>
              ) : (
                <div className="mt-7">
                  {/* Vuelve así desde /r/[id] cuando no hay a quién escribirle. */}
                  {error === "sin_contacto" && (
                    <p role="alert" className="mb-4 rounded-2xl bg-white text-tinta px-5 py-4 font-medium">
                      {tx("No pudimos abrir el contacto de esta publicación. Probá de nuevo en un rato.")}
                    </p>
                  )}
                  <a
                    href={`/r/${p.id}`}
                    className="max-md:hidden min-h-14 flex items-center justify-center rounded-full bg-amarillo text-tinta text-lg font-extrabold px-6 hover:bg-white"
                  >
                    {contacto}
                  </a>
                  <p className="md:mt-3.5 leading-snug max-w-[42ch]">
                    {tx("Arreglás directo con quien lo vende. Esgrimarket no cobra comisión ni maneja la plata.")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 grid md:grid-cols-[1.1fr_1fr] gap-8 md:gap-12">
        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">{tx("Los datos")}</h2>
          <dl className="mt-3">
          <Dato nombre={tx("Qué es")} valor={meta && tx(meta.label)} />
          <Dato
            nombre={tx("Sirve para")}
            valor={
              armas.length === 3
                ? tx("Las tres armas")
                : armas.map((a) => tx(ARMAS[a as keyof typeof ARMAS])).join(", ")
            }
          />
          <Dato
            nombre={tx("Eléctrica")}
            valor={
              p.es_electrica === null ? null : (p.es_electrica as boolean) ? tx("Sí") : tx("No")
            }
          />
          <Dato
            nombre={meta?.talle === "cable" ? LARGO_DE_CABLE[tx.idioma] : tx("Talle")}
            valor={p.talle ? tx(mostrarTalle(p.talle as string)) : null}
          />
          <Dato
            nombre={tx("Empuñadura")}
            valor={
              p.empunadura
                ? tx(EMPUNADURAS[p.empunadura as keyof typeof EMPUNADURAS])
                : null
            }
          />
          <Dato
            nombre={tx("Protección")}
            valor={
              p.nivel_proteccion && p.nivel_proteccion !== "no_aplica"
                ? tx(NIVELES_PROTECCION[p.nivel_proteccion as keyof typeof NIVELES_PROTECCION])
                : null
            }
          />
          <Dato
            nombre={tx("Mano")}
            valor={
              p.mano && p.mano !== "indistinto"
                ? tx(MANOS[p.mano as keyof typeof MANOS])
                : null
            }
          />
          <Dato nombre={tx("Marca")} valor={p.marca as string} />
          <Dato nombre={tx("Año")} valor={p.anio as number} />
          <Dato
            nombre={tx("Estado")}
            valor={tx(ESTADOS[p.estado as keyof typeof ESTADOS])}
          />
          <Dato
            nombre={tx("Disponibles")}
            valor={(p.unidades as number) > 1 ? tx("{0} unidades", p.unidades) : null}
          />
          <Dato
            nombre={tx("Zona de entrega")}
            valor={etiquetaLugar({ pais: p.pais as string, zonas: p.zonas as string[], barrio: p.barrio as string | null }, tx)}
          />
          <Dato
            nombre={tx("Se retira en")}
            valor={sala ? sala.nombre : null}
          />
          </dl>
        </section>

        {(p.descripcion as string) && (
          <section>
            <h2 className="text-2xl font-extrabold tracking-tight">{tx("Lo que cuenta quien lo vende")}</h2>
            <p className="mt-4 whitespace-pre-line max-w-[62ch] leading-relaxed">
              {p.descripcion as string}
            </p>
          </section>
        )}
      </div>

      {otras.length > 0 && (
        <section
          className="hasta-el-pie sobre-album bg-album text-white"
        >
          <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.02em]">
              {tx("Para completar el equipo")}
            </h2>
            <ul className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
              {otras.map((grupo) => (
                <li key={grupo[0].id} className="grid">
                  <TarjetaPublicacion grupo={grupo} cotizacion={cotizacion} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* En el celular el botón no se va de la pantalla: la ficha es larga y
          el que se decide abajo no tiene que volver a subir. */}
      {!vendida && (
        <div className="barra-contacto sobre-album md:hidden fixed inset-x-0 bottom-0 z-30 bg-album-hondo text-white px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center gap-4">
          <p className="whitespace-nowrap leading-tight">
            <span className="block font-extrabold text-xl tabular-nums">{principal}</span>
            {hayVariantes && eleccion && <span className="block text-sm">{eleccion}</span>}
          </p>
          <a
            href={`/r/${p.id}`}
            className="flex-1 min-h-12 flex items-center justify-center rounded-full bg-amarillo text-tinta font-extrabold px-4"
          >
            {contacto}
          </a>
        </div>
      )}
    </>
  );
}
