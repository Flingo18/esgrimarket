import { ESCALAS_TALLE, TIPOS_POR_CATEGORIA } from "./taxonomy.ts";

/** Lo mínimo que hace falta para saber si dos publicaciones son lo mismo. */
export type Agrupable = {
  id: string;
  autor_id: string;
  titulo: string;
  categoria: string;
  tipo: string;
  armas_compatibles: string[];
  es_electrica: boolean | null;
  talle: string | null;
  mano: string | null;
  marca: string | null;
  estado: string;
  moneda_base: string;
  empunadura: string | null;
  nivel_proteccion: string | null;
};

/**
 * El título sin el talle ni la mano: "Careta — China — talle M" y "Careta —
 * China — talle L" son la misma careta.
 *
 * Sólo se sacan los tramos separados por raya que dicen exactamente eso. Un
 * título escrito a mano ("Chaqueta talle 42, poco uso") queda como está: ahí
 * no hay forma de saber qué sobra, y juntar dos cosas distintas es peor que
 * mostrar dos tarjetas.
 */
export function tituloBase(titulo: string): string {
  const tramos = titulo.split(/\s+—\s+/);
  const quedan = tramos.filter(
    (t, i) => i === 0 || !/^(talle\s+\S+|diestro|zurdo)$/i.test(t.trim()),
  );
  return quedan.join(" — ").trim();
}

/** Nunca se juntan cosas de dos personas: el contacto es con una sola. */
export function claveGrupo(p: Agrupable): string {
  return [
    p.autor_id,
    p.categoria,
    p.tipo,
    [...p.armas_compatibles].sort().join("+"),
    (p.marca ?? "").toLowerCase(),
    p.estado,
    p.moneda_base,
    // Una francesa no es una pistola, ni una 350N una 800N.
    p.empunadura ?? "",
    p.nivel_proteccion && p.nivel_proteccion !== "no_aplica" ? p.nivel_proteccion : "",
    // `null` es "no se sabe", que para esto es lo mismo que "no".
    p.es_electrica === true,
    tituloBase(p.titulo).toLowerCase(),
  ].join("|");
}

/**
 * Junta las variantes y respeta el orden en que venía la lista.
 *
 * Dos publicaciones con el mismo talle y la misma mano no son variantes: son
 * dos cosas, casi siempre dos usados distintos. Van cada una por su lado,
 * porque adentro de una figurita no habría cómo distinguirlas.
 */
export function agrupar<T extends Agrupable>(lista: T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const p of lista) {
    const base = claveGrupo(p);
    const clave = lista.some((x) => x.id !== p.id && esIgual(x, p)) ? `${base}|${p.id}` : base;
    const grupo = grupos.get(clave);
    if (grupo) grupo.push(p);
    else grupos.set(clave, [p]);
  }
  return [...grupos.values()].map(ordenarVariantes);
}

function esIgual(a: Agrupable, b: Agrupable): boolean {
  const variante = (p: Agrupable) =>
    `${p.talle?.toUpperCase() ?? ""}|${p.mano === "indistinto" ? "" : (p.mano ?? "")}`;
  return variante(a) === variante(b) && claveGrupo(a) === claveGrupo(b);
}

const LETRAS: readonly string[] = ESCALAS_TALLE.letra;

function pesoTalle(talle: string | null): number {
  if (!talle) return -1;
  const letra = LETRAS.indexOf(talle.toUpperCase());
  if (letra >= 0) return letra;
  const numero = Number.parseFloat(talle);
  return Number.isNaN(numero) ? 999 : numero;
}

export function ordenarVariantes<T extends Agrupable>(grupo: T[]): T[] {
  return [...grupo].sort(
    (a, b) =>
      pesoTalle(a.talle) - pesoTalle(b.talle) ||
      (a.mano ?? "").localeCompare(b.mano ?? ""),
  );
}

export const ordenarTalles = (talles: string[]) => [...talles].sort((a, b) => pesoTalle(a) - pesoTalle(b));

/** "Xs" se cargó así alguna vez: los talles de letra van en mayúscula. */
export function mostrarTalle(talle: string): string {
  return LETRAS.includes(talle.toUpperCase()) ? talle.toUpperCase() : talle;
}

/** Los talles del grupo, sin repetir: "5 diestro" y "5 zurdo" son un talle. */
export function tallesDe(grupo: Agrupable[]): string[] {
  return [...new Set(grupo.flatMap((p) => (p.talle ? [mostrarTalle(p.talle)] : [])))];
}

/* ───────────────────────── El primer equipo ─────────────────────── */

/**
 * Lo que se compra quien arranca, en el orden que aconseja la guía de compra:
 * primero el guante, después careta y chaqueta, y el arma al final.
 */
export const EQUIPO_BASICO = [
  { categoria: "ropa", tipo: "guantes", nombre: "Guante", palabras: ["guante"] },
  { categoria: "ropa", tipo: "careta", nombre: "Careta", palabras: ["careta", "mascara"] },
  { categoria: "ropa", tipo: "chaqueta", nombre: "Chaqueta blanca", palabras: ["chaqueta", "chaquetilla"] },
  { categoria: "ropa", tipo: "pantalon", nombre: "Pantalón", palabras: ["pantalon"] },
  { categoria: "armas", tipo: "completa", nombre: "Arma completa", palabras: ["arma"] },
] as const;

export type Pieza = (typeof EQUIPO_BASICO)[number];

const DESPUES = ["lame", "peto", "medias", "zapatillas", "cable_arma", "cable_careta", "hoja"];
const ORDEN: string[] = [...EQUIPO_BASICO.map((p) => p.tipo), ...DESPUES];

/** Primero lo que necesita quien empieza; los tornillos, al final. */
export function primeroLoBasico<T extends { tipo: string }>(lista: T[]): T[] {
  const peso = (t: string) => (ORDEN.includes(t) ? ORDEN.indexOf(t) : ORDEN.length);
  return [...lista].sort((a, b) => peso(a.tipo) - peso(b.tipo));
}

/** Las piezas del equipo básico que nadie tiene publicadas en esta lista. */
export function piezasQueFaltan(lista: { tipo: string }[], categoria?: string): Pieza[] {
  const hay = new Set(lista.map((p) => p.tipo));
  return EQUIPO_BASICO.filter(
    (p) => !hay.has(p.tipo) && (!categoria || p.categoria === categoria),
  );
}

/** La pieza que alguien está buscando por su nombre: "guantes" es el guante. */
export function esLaBuscada(pieza: Pieza, texto: string): boolean {
  const buscadas = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^a-z0-9]+/);
  return pieza.palabras.some((p) =>
    buscadas.some((b) => b === p || b === `${p}s` || b === `${p}es`),
  );
}

/** Valida lo que llega por la URL de publicar contra la taxonomía. */
export function piezaDesdeURL(
  categoria: unknown,
  tipo: unknown,
): { categoria: keyof typeof TIPOS_POR_CATEGORIA; tipo: string } | null {
  if (typeof categoria !== "string" || typeof tipo !== "string") return null;
  if (!Object.hasOwn(TIPOS_POR_CATEGORIA, categoria)) return null;
  const c = categoria as keyof typeof TIPOS_POR_CATEGORIA;
  return Object.hasOwn(TIPOS_POR_CATEGORIA[c], tipo) ? { categoria: c, tipo } : null;
}
