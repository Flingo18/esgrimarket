import Image from "next/image";
import Link from "next/link";

import { mostrarTalle, tallesDe, tituloBase, type Pieza } from "@/lib/agrupar";
import { Silueta } from "@/components/silueta";
import { convertirPrecio, formatearARS, formatearUSD, type Cotizacion } from "@/lib/dolar";
import { etiquetaZonas } from "@/lib/geo";
import { urlFoto, type PublicacionListada } from "@/lib/publicaciones";
import { ARMAS, ESTADOS, MANOS, metaTipo, type Categoria, type Moneda } from "@/lib/taxonomy";

/** "US$ 79 a 91": repetir la moneda no entra en media pantalla de celular. */
function rango(montos: number[], formatear: (n: number) => string): string {
  const min = Math.min(...montos);
  const max = Math.max(...montos);
  if (min === max) return formatear(min);
  return `${formatear(min)} a ${formatear(max).replace(/^\D+/, "")}`;
}

function PrecioGrupo({
  grupo,
  cotizacion,
}: {
  grupo: PublicacionListada[];
  cotizacion: Cotizacion | null;
}) {
  // El grupo comparte moneda: es parte de lo que lo define.
  const enUSD = grupo[0].moneda_base === "USD";
  const montos = grupo.map((p) => p.monto);
  const min = convertirPrecio(Math.min(...montos), grupo[0].moneda_base as Moneda, cotizacion);
  const otra = enUSD
    ? min.ars !== null && formatearARS(min.ars)
    : min.usd !== null && formatearUSD(min.usd);

  return (
    <span className="mt-auto pt-2.5 block">
      <span className="block text-lg sm:text-[1.4rem] font-extrabold leading-tight tabular-nums">
        {rango(montos, enUSD ? formatearUSD : formatearARS)}
      </span>
      {otra && (
        <span className="block text-sm text-tinta-suave tabular-nums">
          {new Set(montos).size > 1 ? "desde " : "≈ "}
          {otra}
        </span>
      )}
    </span>
  );
}

/** Qué cambia entre las publicaciones del grupo, o el dato si hay una sola. */
function detalle(grupo: PublicacionListada[]): string {
  const p = grupo[0];
  const meta = metaTipo(p.categoria as Categoria, p.tipo);
  const talles = tallesDe(grupo);
  const manos = new Set(grupo.map((x) => x.mano).filter((m) => m && m !== "indistinto"));

  const partes: string[] = [];
  // Si sirve para las tres armas no vale la pena listarlas: ocupa lugar y no
  // ayuda a decidir.
  if (p.armas_compatibles.length > 0 && p.armas_compatibles.length < 3) {
    partes.push(p.armas_compatibles.map((a) => ARMAS[a as keyof typeof ARMAS]).join(" y "));
  }
  if (talles.length > 0) {
    // Un cable no tiene "talle": tiene largo. Decirlo mal delata que el que
    // armó esto no practica el deporte.
    const nombre = meta?.talle === "cable" ? "" : talles.length > 1 ? "talles " : "talle ";
    partes.push(nombre + talles.map(mostrarTalle).join(", "));
  }
  if (manos.size === 2) partes.push("diestro y zurdo");
  else if (manos.size === 1) {
    partes.push(MANOS[[...manos][0] as keyof typeof MANOS].toLowerCase());
  }

  const texto = partes.join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Una figurita: un producto con todos sus talles adentro.
 *
 * Lleva a la variante más barata, que es la del precio que se lee primero; en
 * la ficha se cambia de talle.
 */
export function TarjetaPublicacion({
  grupo,
  cotizacion,
  prioridad = false,
}: {
  grupo: PublicacionListada[];
  cotizacion: Cotizacion | null;
  /** Para las que se ven sin bajar: su foto no espera. */
  prioridad?: boolean;
}) {
  const p = grupo.reduce((a, b) => (b.monto < a.monto ? b : a));
  const conFoto = grupo.find((x) => x.id === p.id && x.fotos.length) ?? grupo.find((x) => x.fotos.length);
  const foto = conFoto && [...conFoto.fotos].sort((a, b) => a.orden - b.orden)[0];
  const [nombre, ...resto] = tituloBase(p.titulo).split(" — ");
  const info = detalle(grupo);

  return (
    <Link
      href={`/p/${p.id}`}
      className="figurita flex flex-col rounded-2xl bg-figurita text-tinta p-2 sm:p-2.5 pb-3.5"
    >
      <span className="block aspect-square relative overflow-hidden rounded-lg bg-figurita-foto">
        {foto ? (
          <Image
            src={urlFoto(foto.path)}
            alt=""
            fill
            loading={prioridad ? "eager" : "lazy"}
            sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 260px"
            className="object-cover"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-tinta-suave text-sm">
            Sin foto
          </span>
        )}
      </span>

      <div className="flex flex-1 flex-col px-1 sm:px-1.5 pt-3">
        <h3 className="text-base sm:text-xl font-extrabold leading-[1.12] text-balance line-clamp-3">
          {nombre}
        </h3>
        {info && <span className="mt-1 block text-sm text-tinta-suave leading-snug">{info}</span>}
        <span className="mt-1 block text-sm text-tinta-suave leading-snug">
          {[ESTADOS[p.estado as keyof typeof ESTADOS], ...resto].join(", ")}
          <span className="hidden sm:inline"> · {etiquetaZonas(p.zonas, p.barrio)}</span>
        </span>
        <PrecioGrupo grupo={grupo} cotizacion={cotizacion} />
      </div>
    </Link>
  );
}

/**
 * El hueco del álbum: una pieza del primer equipo que nadie publicó.
 *
 * Le dice a quien busca que no es que no la encontró, y a quien tiene una
 * guardada, que alguien la está esperando. Lleva a publicar con la pieza ya
 * elegida.
 */
export function Hueco({ pieza, filtrado }: { pieza: Pieza; filtrado: boolean }) {
  return (
    <Link
      href={`/publicar?categoria=${pieza.categoria}&tipo=${pieza.tipo}`}
      className="figurita flex min-h-56 flex-col rounded-2xl border-[3px] border-dashed border-album-linea bg-album-hondo text-white p-3 sm:p-4"
    >
      <Silueta tipo={pieza.tipo} className="m-auto w-full max-w-44 min-h-0 text-album-linea" />
      <h3 className="mt-3 text-base sm:text-xl font-extrabold leading-[1.12]">{pieza.nombre}</h3>
      <span className="mt-1 text-sm leading-snug">
        {filtrado ? "No hay con lo que elegiste" : "Nadie publicó todavía"}
      </span>
      <span className="mt-3 font-bold text-amarillo leading-snug underline decoration-2 underline-offset-4">
        ¿Tenés para vender? Publicalo
      </span>
    </Link>
  );
}
