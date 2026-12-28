import { agrupar, claveGrupo, mostrarTalle, tallesDe, tituloBase, type Agrupable } from "./agrupar.ts";
import { formatearARS, formatearUSD } from "./dolar.ts";
import { etiquetaZonas } from "./geo.ts";
import { ARMAS, ESTADOS } from "./taxonomy.ts";

/** Lo que hace falta de una publicación para armar su posteo. */
export type ParaPostear = Agrupable & { monto: number; zonas: string[]; creado_en: string };

export type Posteo = { id: string; clave: string; titulo: string; texto: string };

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
 * El texto del posteo. Va sin voseo, para que sirva en cualquier país, y sin
 * la descripción: es texto libre y ahí suele haber teléfonos.
 */
export function textoDe(grupo: ParaPostear[]): string {
  const p = grupo[0];
  const armas = p.armas_compatibles.filter((a) => a in ARMAS);
  const zonas = etiquetaZonas(p.zonas);
  return [
    tituloLimpio(p.titulo),
    "",
    precioDe(grupo),
    [estadoDe(p), detalleDe(grupo)].filter(Boolean).join(" · "),
    zonas && `Entrega en ${zonas}`,
    "",
    "Para contactar a quien vende: esgrimarket.com.ar (link en la bio).",
    "",
    ["esgrima", "fencing", ...armas, "equipodeesgrima", "esgrimarket"].map((t) => `#${t}`).join(" "),
  ].join("\n").replace(/\n{3,}/g, "\n\n");
}

/**
 * Los productos nuevos, del más viejo al más nuevo, uno por posteo.
 *
 * Se agrupa igual que en la portada: ocho talles del mismo guante son un
 * posteo y no ocho. Un talle que se suma a algo ya publicado antes de `desde`
 * no es un producto nuevo, así que ese grupo no entra.
 */
export function posteosNuevos(lista: ParaPostear[], desde: Date, ahora: Date): Posteo[] {
  const cuando = (p: ParaPostear) => new Date(p.creado_en).getTime();
  return agrupar(lista)
    .map((grupo) => ({ grupo, primera: grupo.reduce((a, b) => (cuando(b) < cuando(a) ? b : a)) }))
    .filter(({ grupo, primera }) =>
      cuando(primera) >= desde.getTime() &&
      grupo.every((p) => cuando(p) <= ahora.getTime() - ESPERA_MS))
    .sort((a, b) => cuando(a.primera) - cuando(b.primera))
    .map(({ grupo, primera }) => ({
      id: primera.id,
      clave: claveGrupo(primera),
      titulo: tituloLimpio(primera.titulo),
      texto: textoDe(grupo),
    }));
}
