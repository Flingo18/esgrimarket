import { agrupar, mostrarTalle, tallesDe, tituloBase, type Agrupable } from "./agrupar.ts";
import { formatearARS, formatearUSD } from "./dolar.ts";
import { etiquetaZonas, paisDeZonas, type PaisEntrega } from "./geo.ts";
import { ARMAS, ESTADOS } from "./taxonomy.ts";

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

/** El título sale tal cual lo escribió alguien: sin teléfonos y en un renglón. */
export function tituloLimpio(titulo: string): string {
  const limpio = tituloBase(titulo)
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "")
    .replace(/[@#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return limpio || "Equipo de esgrima";
}

/** "US$ 18 a 23" si las variantes no cuestan lo mismo. */
export function precioDe(grupo: ParaPostear[]): string {
  const formatear = grupo[0].moneda_base === "USD" ? formatearUSD : formatearARS;
  const montos = grupo.map((p) => Number(p.monto));
  const min = Math.min(...montos);
  const max = Math.max(...montos);
  return min === max ? formatear(min) : `${formatear(min)} a ${formatear(max).replace(/^\D+/, "")}`;
}

const enLista = (xs: string[]) =>
  xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`;

/** "Talles 6, 7 y 8 · Diestro y zurdo". Vacío si no aplica. */
export function detalleDe(grupo: ParaPostear[]): string {
  const talles = tallesDe(grupo).map(mostrarTalle);
  const manos = [...new Set(grupo.map((p) => p.mano))].filter((m) => m === "diestro" || m === "zurdo").sort();
  const mano = enLista(manos as string[]);
  return [
    talles.length ? `${talles.length > 1 ? "Talles" : "Talle"} ${enLista(talles)}` : "",
    mano && mano[0].toUpperCase() + mano.slice(1),
  ].filter(Boolean).join(" · ");
}

export const estadoDe = (p: ParaPostear): string => ESTADOS[p.estado as keyof typeof ESTADOS] ?? "";

/**
 * Lo que va fijo en el posteo. La frase de arriba la escribe una IA en n8n;
 * el precio, los talles y el link salen de acá para que no pueda equivocarlos.
 *
 * Va sin voseo, para que sirva en cualquier país, y sin la descripción: es
 * texto libre y ahí suele haber teléfonos.
 */
export function datosDe(grupo: ParaPostear[]): string {
  const p = grupo[0];
  const zonas = etiquetaZonas(p.zonas);
  return [
    precioDe(grupo),
    [estadoDe(p), detalleDe(grupo)].filter(Boolean).join(" · "),
    zonas && `Entrega en ${zonas}`,
  ].filter(Boolean).join("\n");
}

export function cierreDe(p: ParaPostear): string {
  const armas = p.armas_compatibles.filter((a) => a in ARMAS);
  const etiquetas = ["esgrima", "fencing", ...armas, "equipodeesgrima", "esgrimarket"];
  return [
    `Ver la publicación y contactar a quien vende: ${linkCorto(p.id).replace("https://", "")}`,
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
      titulo: tituloLimpio(primera.titulo),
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
  return { titulo: tituloLimpio(primera.titulo), datos: datosDe(grupo), link: linkCorto(primera.id) };
}
