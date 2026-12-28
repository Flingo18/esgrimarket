import { mostrarTalle, ordenarTalles } from "./agrupar.ts";
import { ARMAS, CATEGORIAS, TIPOS_POR_CATEGORIA, type Categoria } from "./taxonomy.ts";

/** Los filtros del mapa de productos. `que` es "categoria" o "categoria:tipo". */
export type FiltroMapa = { que?: string; arma?: string; mano?: string; estado?: string; talle?: string };

type Filtrable = {
  categoria: string;
  tipo: string;
  armas_compatibles: string[];
  mano: string | null;
  estado: string;
  talle: string | null;
};

/** Para buscar alcanza con esto: "excelente" o "bueno" se lee en la tarjeta. */
export const ESTADOS_MAPA = {
  nuevo: { label: "Nuevo", valores: ["nuevo"] },
  usado: { label: "Usado", valores: ["usado_excelente", "usado_bueno"] },
  repuestos: { label: "Para repuestos o reparar", valores: ["usado_repuestos"] },
} as const;

const CUMPLE: Record<keyof FiltroMapa, (p: Filtrable, v: string) => boolean> = {
  que: (p, v) => v === p.categoria || v === `${p.categoria}:${p.tipo}`,
  arma: (p, v) => p.armas_compatibles.includes(v),
  // Lo que no tiene mano, como una careta, le sirve a cualquiera.
  mano: (p, v) => !p.mano || p.mano === "indistinto" || p.mano === v,
  estado: (p, v) =>
    (ESTADOS_MAPA[v as keyof typeof ESTADOS_MAPA].valores as readonly string[]).includes(p.estado),
  talle: (p, v) => p.talle !== null && mostrarTalle(p.talle) === v,
};

export function filtrarMapa<T extends Filtrable>(lista: T[], f: FiltroMapa): T[] {
  const activos = (Object.keys(CUMPLE) as (keyof FiltroMapa)[]).filter((k) => f[k]);
  return lista.filter((p) => activos.every((k) => CUMPLE[k](p, f[k]!)));
}

/** Lo que no existe se ignora. El talle sólo vale con un producto elegido. */
export function filtroMapaDesdeURL(params: Record<string, string | string[] | undefined>): FiltroMapa {
  const leer = (k: string) => (typeof params[k] === "string" && params[k] ? (params[k] as string) : undefined);
  const de = (k: string, opciones: object) => {
    const v = leer(k);
    return v && Object.hasOwn(opciones, v) ? v : undefined;
  };
  const [cat, tipo] = (leer("que") ?? "").split(":");
  const categoria = Object.hasOwn(CATEGORIAS, cat) ? (cat as Categoria) : null;
  const conTipo = categoria && tipo && Object.hasOwn(TIPOS_POR_CATEGORIA[categoria], tipo);
  return {
    que: conTipo ? `${categoria}:${tipo}` : (categoria ?? undefined),
    arma: de("arma", ARMAS),
    mano: de("mano", { diestro: 1, zurdo: 1 }),
    estado: de("estado", ESTADOS_MAPA),
    talle: conTipo ? leer("talle")?.slice(0, 20) : undefined,
  };
}

/** Cuántas quedarían eligiendo `valor` en `clave`, con los demás filtros como están. */
export function cuantasCon(lista: Filtrable[], f: FiltroMapa, clave: keyof FiltroMapa, valor: string): number {
  return filtrarMapa(lista, { ...f, [clave]: valor }).length;
}

/** Los talles que hay del producto elegido, y el elegido aunque ya no quede. */
export function tallesDelMapa(lista: Filtrable[], f: FiltroMapa): string[] {
  if (!f.que?.includes(":")) return [];
  const hay = filtrarMapa(lista, { ...f, talle: undefined }).flatMap((p) => (p.talle ? [mostrarTalle(p.talle)] : []));
  return ordenarTalles([...new Set(f.talle ? [...hay, f.talle] : hay)]);
}
