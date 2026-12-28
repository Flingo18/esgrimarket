import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Link from "next/link";

import { Filtros } from "@/components/filtros";
import { Hueco, TarjetaPublicacion } from "@/components/tarjeta-publicacion";
import { ComoFunciona } from "@/components/como-funciona";
import { TorneosProximos } from "@/components/torneos-proximos";
import { agrupar, esLaBuscada, piezasQueFaltan, primeroLoBasico } from "@/lib/agrupar";
import { obtenerCotizacion } from "@/lib/dolar";
import { LIMITE_LISTADO, listarPublicaciones, type Filtros as TipoFiltros } from "@/lib/publicaciones";
import { ZONAS, ZONAS_PAISES } from "@/lib/geo";
import { ARMAS, CATEGORIAS, MANOS } from "@/lib/taxonomy";

const ORDENES = { reciente: 1, barato: 1, caro: 1 };

// Propio y no heredado: el inicio es el inicio, el resto no lo es.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const tx = await traductor();
  const params = await searchParams;
  const leer = (k: string) => {
    const v = params[k];
    return typeof v === "string" && v ? v : undefined;
  };

  // Un valor que no existe se ignora: si llegara a la consulta, un enlace mal
  // copiado diría "no hay nada" cuando sí hay.
  const elegido = <T extends object>(k: string, opciones: T) => {
    const v = leer(k);
    return v && Object.hasOwn(opciones, v) ? (v as keyof T & string) : undefined;
  };

  const filtros: TipoFiltros = {
    texto: leer("q"),
    categoria: elegido("categoria", CATEGORIAS),
    arma: elegido("arma", ARMAS),
    mano: elegido("mano", MANOS),
    zona: elegido("zona", { ...ZONAS, ...ZONAS_PAISES }),
    orden: elegido("orden", ORDENES),
  };

  // En paralelo: la cotización no depende del listado y esperarlas en serie
  // sumaría medio segundo a cada carga.
  const [listado, cotizacion] = await Promise.all([
    listarPublicaciones(filtros),
    obtenerCotizacion(),
  ]);

  const fallo = listado === null;
  const publicaciones = listado ?? [];
  const hayFiltros = Object.entries(filtros).some(([k, v]) => v && k !== "orden");

  // Sin orden elegido va primero lo que se compra quien arranca, y no el
  // último tornillo publicado.
  const grupos = agrupar(
    filtros.orden ? publicaciones : primeroLoBasico(publicaciones),
  );

  // Con la lista cortada o la consulta caída no se sabe qué falta. Y buscando
  // por texto va sólo el hueco de lo que se buscó: quien escribe "carretel" no
  // está armando su primer equipo.
  const { texto } = filtros;
  const faltan =
    fallo || filtros.orden || publicaciones.length >= LIMITE_LISTADO
      ? []
      : piezasQueFaltan(publicaciones, filtros.categoria).filter(
          (pieza) => !texto || esLaBuscada(pieza, texto),
        );

  const casillas: React.ReactNode[] = grupos.map((grupo, i) => (
    <li key={grupo[0].id} className="grid">
      <TarjetaPublicacion grupo={grupo} cotizacion={cotizacion} prioridad={i < 4} />
    </li>
  ));
  // Repartidos entre las figuritas y no juntos al final, donde no los ve nadie.
  faltan.forEach((pieza, i) => {
    casillas.splice(
      2 + i * 3,
      0,
      <li key={pieza.tipo} className="grid">
        <Hueco pieza={pieza} filtrado={hayFiltros} />
      </li>,
    );
  });

  return (
    <>
      <div className="sobre-album bg-album text-white">
        <div className="mx-auto max-w-[88rem] px-4 lg:px-8 pt-4 lg:pt-8 pb-14 grid gap-7 lg:grid-cols-[21rem_1fr] lg:gap-10">
          <div className="lg:self-start lg:[@media(min-height:860px)]:sticky lg:top-24 lg:has-[details[open]]:static">
            <h1 className="text-[2.6rem] sm:text-6xl font-black leading-[0.95] tracking-[-0.03em] text-balance">
              {tx("Armá tu primer equipo de esgrima")}
            </h1>
            <p className="mt-4 mb-5 text-lg leading-snug max-w-[36ch] text-pretty">
              {tx("Nuevo y usado, entre gente que entrena. Arreglás directo por WhatsApp.")}
            </p>

            <Filtros
              valores={{
                q: leer("q"),
                categoria: filtros.categoria,
                arma: filtros.arma,
                mano: filtros.mano,
                zona: filtros.zona,
                orden: filtros.orden,
              }}
            />

            <p className="mt-3 max-lg:hidden">
              <Link
                href="/comprar-equipamiento-esgrima-argentina"
                className="font-bold underline decoration-2 underline-offset-4"
              >
                {tx("Qué necesitás para empezar")}
              </Link>
            </p>
            <p className="mt-3 max-lg:hidden">
              {tx("¿Falta tu sala o un torneo?")}{" "}
              <a href="#comunidad" className="font-bold underline decoration-2 underline-offset-4">
                {tx("Agregalo vos")}
              </a>
            </p>
          </div>

          <section aria-labelledby="publicado">
            <h2
              id="publicado"
              className={hayFiltros && grupos.length > 0 ? "mb-4 text-xl font-extrabold" : "sr-only"}
            >
              {hayFiltros && grupos.length > 0 ? (
                <>
                  {grupos.length === 1 ? tx("1 producto") : tx("{0} productos", grupos.length)} {tx("con lo que elegiste.")}{" "}
                  <Link href="/" className="font-bold underline decoration-2 underline-offset-4">
                    {tx("Ver todo")}
                  </Link>
                </>
              ) : (
                tx("Lo que hay publicado")
              )}
            </h2>
            {publicaciones.length === 0 && (
              <div className="mb-5">
                <p className="text-2xl font-extrabold">
                  {fallo
                    ? tx("No pudimos cargar las publicaciones")
                    : hayFiltros
                      ? tx("No hay nada con lo que elegiste")
                      : tx("Todavía no hay publicaciones")}
                </p>
                <p className="mt-1.5 text-lg max-w-[48ch]">
                  {fallo ? (
                    tx("Es un problema nuestro. Volvé a cargar la página en un rato.")
                  ) : hayFiltros ? (
                    <>
                      {tx("Probá aflojando alguno, o")}{" "}
                      <Link href="/" className="font-bold underline underline-offset-4">
                        {tx("mirá todo lo publicado")}
                      </Link>
                      .
                    </>
                  ) : (
                    tx("Sé el primero. Publicá ese florete que no usás más, esa chaqueta que te quedó chica, o el bolso que juntó polvo todo el año.")
                  )}
                </p>
              </div>
            )}

            {casillas.length > 0 && (
              <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                {casillas}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-10">
        <p className="lg:hidden">
          <Link
            href="/comprar-equipamiento-esgrima-argentina"
            className="text-acento font-bold underline underline-offset-4"
          >
            {tx("¿Estás empezando? Qué necesitás y qué conviene comprar usado")}
          </Link>
        </p>

        {/* Quien entra a mirar equipamiento se cruza con las fechas que se le
            vienen encima. */}
        <TorneosProximos />

        {/* A quien administra le escriben para pedirle que cargue salas y
            torneos, y eso pasa cuando la página no dice que los carga la
            comunidad. */}
        <div id="comunidad" className="mt-8 scroll-mt-32">
          <ComoFunciona />
        </div>
      </div>
    </>
  );
}
