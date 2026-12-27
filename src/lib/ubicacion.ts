import { simplificar } from "./desafios/buscar-salas.ts";
import { etiquetaZonas, ZONAS, type ZonaId } from "./geo.ts";
import { type Tx, txEs } from "./idioma/idioma.ts";
import { esPaisSala, nombrePais } from "./paises.ts";

/**
 * Dónde está lo que se vende, y el filtro por país, provincia y ciudad.
 *
 * En Argentina `zonas` son identificadores de `ZONAS` y puede haber varios. En
 * otro país es una sola: el nombre de la provincia o el estado, como lo
 * escribió la persona. Por eso se comparan sin acentos ni mayúsculas:
 * "Sao Paulo" y "São Paulo" son el mismo lugar.
 */
export type Lugar = { pais: string; zonas: string[]; barrio: string | null };

/** Vacío = todos los países. */
export type FiltroLugar = { pais?: string; provincia?: string; ciudad?: string };

export type Opcion = { id: string; cuantas: number };

const igual = (a: string, b: string) => simplificar(a) === simplificar(b);

/** Un nombre de lugar escrito a mano, sin lo que rompería la consulta. */
export const limpiarLugar = (s: string) => s.replace(/[,{}()"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

/** Las zonas de un formulario: en Argentina, de la lista; afuera, una sola y escrita a mano. */
export function leerZonas(valores: unknown[], pais: string): string[] {
  const textos = valores.map((v) => limpiarLugar(String(v))).filter(Boolean);
  return pais === "AR" ? textos.filter((z) => Object.hasOwn(ZONAS, z)) : textos.slice(0, 1);
}

/** Entregando en CABA y en otro lado, el barrio es el de CABA. */
const provinciaDelBarrio = (l: Lugar) => (l.pais === "AR" && l.zonas.includes("caba") ? "caba" : l.zonas[0]);

export function coincide(l: Lugar, f: FiltroLugar): boolean {
  if (f.pais && l.pais !== f.pais) return false;
  if (f.provincia && !l.zonas.some((z) => igual(z, f.provincia!))) return false;
  if (f.ciudad) {
    if (!l.barrio || !igual(l.barrio, f.ciudad)) return false;
    if (f.provincia && !igual(provinciaDelBarrio(l), f.provincia)) return false;
  }
  return true;
}

/** Junta las escrituras distintas de lo mismo y las cuenta. */
function contar(nombres: string[]): Opcion[] {
  const grupos = new Map<string, Opcion>();
  for (const n of nombres) {
    const clave = simplificar(n);
    const g = grupos.get(clave);
    if (g) g.cuantas++;
    else grupos.set(clave, { id: n, cuantas: 1 });
  }
  return [...grupos.values()];
}

/** Lo elegido va siempre, aunque ya no tenga nada: si no, la lista diría "todas". */
function conElegida(opciones: Opcion[], elegida?: string): Opcion[] {
  if (!elegida || opciones.some((o) => o.id === elegida)) return opciones;
  const otra = opciones.find((o) => igual(o.id, elegida));
  return otra
    ? opciones.map((o) => (o === otra ? { ...o, id: elegida } : o))
    : [...opciones, { id: elegida, cuantas: 0 }];
}

/** Los lugares donde hay algo publicado, y el elegido. */
export function opcionesDeLugar(lugares: Lugar[], f: FiltroLugar) {
  const delPais = f.pais ? lugares.filter((l) => l.pais === f.pais) : [];
  const deLaProvincia = f.provincia ? delPais.filter((l) => coincide(l, { provincia: f.provincia })) : [];
  return {
    paises: conElegida(contar(lugares.map((l) => l.pais)), f.pais),
    provincias: conElegida(contar(delPais.flatMap((l) => l.zonas)), f.provincia),
    ciudades: conElegida(
      contar(deLaProvincia.flatMap((l) => (l.barrio && igual(provinciaDelBarrio(l), f.provincia!) ? [l.barrio] : []))),
      f.ciudad,
    ),
  };
}

/** Todas las formas en que está escrito un lugar, para buscarlas en la base. */
export function escrituras(lugares: Lugar[], f: FiltroLugar) {
  const hallados = lugares.filter((l) => coincide(l, f));
  return {
    hay: hallados.length > 0,
    zonas: f.provincia ? [...new Set(hallados.flatMap((l) => l.zonas.filter((z) => igual(z, f.provincia!))))] : null,
    barrios: f.ciudad ? [...new Set(hallados.flatMap((l) => (l.barrio ? [l.barrio] : [])))] : null,
  };
}

/** Lo que viene en la dirección. `null` = no se eligió ningún lugar. */
export function lugarDesdeURL(leer: (k: string) => string | undefined): FiltroLugar | null {
  // `zona` es como se llamaba antes: hay enlaces compartidos que la usan.
  const vieja = leer("zona");
  if (vieja && Object.hasOwn(ZONAS, vieja)) return { pais: "AR", provincia: vieja };
  const pais = leer("pais");
  if (!pais) return null;
  if (!esPaisSala(pais)) return {};
  const leida = leer("provincia");
  // La provincia de un país no sirve en otro: queda sólo el país.
  const provincia = leida && Object.hasOwn(ZONAS, leida) === (pais === "AR") ? leida : undefined;
  return { pais, provincia, ciudad: provincia ? leer("ciudad") : undefined };
}

/**
 * El lugar con el que abre el listado: la provincia de quien mira, si ahí hay
 * algo; si no, su país; si tampoco, todo. `sinNadaEn` avisa de ese último caso.
 */
export function lugarPorDefecto(
  lugares: Lugar[],
  mio: { pais: string | null; provincia?: string },
): { filtro: FiltroLugar; sinNadaEn?: string } {
  if (!esPaisSala(mio.pais)) return { filtro: {} };
  const pais = mio.pais;
  const intentos: FiltroLugar[] = [...(mio.provincia ? [{ pais, provincia: mio.provincia }] : []), { pais }];
  const filtro = intentos.find((f) => lugares.some((l) => coincide(l, f)));
  if (filtro) return { filtro };
  return lugares.length > 0 ? { filtro: {}, sinNadaEn: pais } : { filtro: {} };
}

export const etiquetaProvincia = (id: string, pais: string, tx: Tx = txEs) =>
  pais === "AR" ? tx(ZONAS[id as ZonaId]?.label ?? id) : id;

/** "Palermo y GBA Norte", "Villa María, Córdoba", "Campinas, São Paulo, Brasil". */
export function etiquetaLugar(l: Lugar, tx: Tx = txEs): string {
  if (l.pais !== "AR") return [l.barrio, l.zonas[0], tx(nombrePais(l.pais))].filter(Boolean).join(", ");
  const zonas = etiquetaZonas(l.zonas, l.barrio, tx);
  return l.barrio && !l.zonas.includes("caba") ? `${l.barrio}, ${zonas}` : zonas;
}

/** El filtro elegido, en palabras: "Palermo, Ciudad de Buenos Aires". */
export function etiquetaFiltro(f: FiltroLugar, tx: Tx = txEs): string {
  if (!f.pais) return "";
  if (!f.provincia) return tx(nombrePais(f.pais));
  return [f.ciudad, etiquetaProvincia(f.provincia, f.pais, tx)].filter(Boolean).join(", ");
}
