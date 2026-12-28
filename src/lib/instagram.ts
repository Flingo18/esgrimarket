import { agrupar, mostrarTalle, tallesDe, tituloBase, type Agrupable } from "./agrupar.ts";
import { formatearARS, formatearUSD } from "./dolar.ts";
import { etiquetaZonas, paisDeZonas, type PaisEntrega } from "./geo.ts";
import { crearTx, txEs, type Tx } from "./idioma/idioma.ts";
import { PT } from "./idioma/pt.ts";
import { ARMAS, ESTADOS } from "./taxonomy.ts";

const txPt = crearTx("pt", PT);

/** En qué idioma sale: la cuenta de Brasil en portugués, el resto en castellano. */
export const idiomaDe = (p: { zonas: string[] }): Tx => (paisDeZonas(p.zonas) === "BR" ? txPt : txEs);

/** Lo que hace falta de una publicación para armar su posteo. */
export type ParaPostear = Agrupable & { monto: number; zonas: string[]; creado_en: string; instagram_en: string | null; en_instagram: boolean; instagram_post_id?: string | null; instagram_historia_id?: string | null };

export type Posteo = {
  id: string;
  /** Todos los talles: se marcan juntos como posteados. */
  ids: string[];
  titulo: string;
  /** Precio, estado, talles y zona. */
  datos: string;
  /** El link y los hashtags. */
  cierre: string;
  link: string;
};

/** Los ocho primeros del id: alcanza para no repetirse y se puede tipear. */
export const linkCorto = (id: string): string =>
  `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://esgrimarket.com.ar"}/i/${id.slice(0, 8)}`;

/** Media hora para arrepentirse, corregir el precio o cambiar la foto. */
export const ESPERA_MS = 30 * 60 * 1000;

/**
 * El título sale tal cual lo escribió alguien: sin teléfonos y en un renglón.
 * Sólo se traduce si es justo una palabra de las nuestras ("Careta").
 */
export function tituloLimpio(titulo: string, tx: Tx = txEs): string {
  const limpio = tituloBase(titulo)
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "")
    .replace(/[@#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return limpio ? tx(limpio) : tx("Equipo de esgrima");
}

/** "US$ 18 a 23" si las variantes no cuestan lo mismo. */
export function precioDe(grupo: ParaPostear[]): string {
  const tx = idiomaDe(grupo[0]);
  const enMoneda = grupo[0].moneda_base === "USD" ? formatearUSD : formatearARS;
  const formatear = (monto: number) => enMoneda(monto, tx.region);
  const montos = grupo.map((p) => Number(p.monto));
  const min = Math.min(...montos);
  const max = Math.max(...montos);
  return min === max ? formatear(min) : tx("{0} a {1}", formatear(min), formatear(max).replace(/^\D+/, ""));
}

const enLista = (xs: string[], tx: Tx) =>
  xs.length < 2 ? (xs[0] ?? "") : tx("{0} y {1}", xs.slice(0, -1).join(", "), xs.at(-1));

/** "Talles 6, 7 y 8 · Diestro y zurdo". Vacío si no aplica. */
export function detalleDe(grupo: ParaPostear[]): string {
  const tx = idiomaDe(grupo[0]);
  const talles = enLista(tallesDe(grupo).map(mostrarTalle), tx);
  const varios = tallesDe(grupo).length > 1;
  const manos = [...new Set(grupo.map((p) => p.mano))].filter((m) => m === "diestro" || m === "zurdo").sort()
    .map((m) => (m === "diestro" ? tx("Diestro") : tx("Zurdo")).toLowerCase());
  const mano = enLista(manos, tx);
  return [
    talles && `${varios ? tx("Talles") : tx("Talle")} ${talles}`,
    mano && mano[0].toUpperCase() + mano.slice(1),
  ].filter(Boolean).join(" · ");
}

export const estadoDe = (p: ParaPostear): string => idiomaDe(p)(ESTADOS[p.estado as keyof typeof ESTADOS] ?? "");

/**
 * Lo que va fijo en el posteo. La frase de arriba la escribe una IA en n8n;
 * el precio, los talles y el link salen de acá para que no pueda equivocarlos.
 *
 * Va sin voseo, para que sirva en cualquier país, y sin la descripción: es
 * texto libre y ahí suele haber teléfonos.
 */
export function datosDe(grupo: ParaPostear[]): string {
  const p = grupo[0];
  const tx = idiomaDe(p);
  const zonas = etiquetaZonas(p.zonas, null, tx);
  return [
    precioDe(grupo),
    [estadoDe(p), detalleDe(grupo)].filter(Boolean).join(" · "),
    zonas && tx("Entrega en {0}", zonas),
  ].filter(Boolean).join("\n");
}

export function cierreDe(p: ParaPostear): string {
  const armas = p.armas_compatibles.filter((a) => a in ARMAS);
  const tx = idiomaDe(p);
  const sinEspacios = (t: string) => t.toLowerCase().replace(/\s+/g, "");
  const etiquetas = [
    "esgrima", "fencing", ...armas.map((a) => sinEspacios(tx(ARMAS[a as keyof typeof ARMAS]))),
    sinEspacios(tx("Equipo de esgrima")), "esgrimarket",
  ];
  return [
    tx("Ver la publicación y contactar a quien vende: {0}", linkCorto(p.id).replace("https://", "")),
    etiquetas.map((t) => `#${t}`).join(" "),
  ].join("\n\n");
}

/**
 * Los productos que todavía no salieron en Instagram, uno por posteo.
 *
 * Se agrupa igual que en la portada: ocho talles del mismo guante son un
 * posteo y no ocho. Si alguno del grupo ya salió, el grupo ya salió: sumar un
 * talle no es un producto nuevo. Y si quien vende pidió que no salga, no sale.
 *
 * Primero lo último que se publicó, así lo nuevo no hace cola atrás de lo viejo.
 *
 * Cada país tiene su cuenta y su cola: se filtra antes de agrupar para que el
 * mismo producto en dos países sean dos posteos.
 */
export function posteosPendientes(lista: ParaPostear[], ahora: Date, pais: PaisEntrega = "AR"): Posteo[] {
  const cuando = (p: ParaPostear) => new Date(p.creado_en).getTime();
  return agrupar(lista.filter((p) => paisDeZonas(p.zonas) === pais))
    .filter((grupo) => grupo.every((p) => p.en_instagram && !p.instagram_en && cuando(p) <= ahora.getTime() - ESPERA_MS))
    .map((grupo) => ({ grupo, primera: grupo.reduce((a, b) => (cuando(b) < cuando(a) ? b : a)) }))
    .sort((a, b) => cuando(b.primera) - cuando(a.primera))
    .map(({ grupo, primera }) => ({
      id: primera.id,
      ids: grupo.map((p) => p.id),
      titulo: tituloLimpio(primera.titulo, idiomaDe(primera)),
      datos: datosDe(grupo),
      cierre: cierreDe(primera),
      link: linkCorto(primera.id),
    }));
}

/**
 * El producto de un posteo o de una historia, para contestarle a quien pide
 * INFO. `null` si ya no está publicado.
 */
export function productoDelPosteo(lista: ParaPostear[], posteo: string): Pick<Posteo, "titulo" | "datos" | "link"> | null {
  const suya = (p: ParaPostear) => p.instagram_post_id === posteo || p.instagram_historia_id === posteo;
  const primera = lista.find(suya);
  if (!primera) return null;
  const grupo = agrupar(lista.filter(suya)).flat();
  return { titulo: tituloLimpio(primera.titulo, idiomaDe(primera)), datos: datosDe(grupo), link: linkCorto(primera.id) };
}
