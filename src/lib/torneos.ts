import { type Tx, txEs } from "./idioma/idioma";
import { nombrePais } from "./paises";

/**
 * Federaciones, en lista cerrada.
 *
 * Un torneo lo organiza una federación o un club. Para el club se apunta a la
 * sala del mapa, así que esta lista sólo cubre lo federativo — que es estable
 * y se puede enumerar.
 *
 * Si falta alguna o algún nombre está mal, se corrige acá y nada más: los
 * torneos ya cargados no se tocan.
 */
export const FEDERACIONES = {
  fae: "FAE — Federación Argentina de Esgrima",
  fecba: "Federación de Esgrima de la Ciudad de Buenos Aires",
  cordoba: "Federación Cordobesa de Esgrima",
  santafe: "Federación Santafesina de Esgrima",
  mendoza: "Federación Mendocina de Esgrima",
  fueguina: "Federación de Esgrima Fueguina",
  internacional: "Internacional",
} as const;

export type FederacionId = keyof typeof FEDERACIONES;

/** Las federaciones regionales de cada país, para afiliar una sala. */
const REGIONALES: Record<string, readonly FederacionId[]> = {
  AR: ["fecba", "cordoba", "santafe", "mendoza", "fueguina"],
};

export const regionalesDe = (pais: string) =>
  (REGIONALES[pais] ?? []).map((id) => ({ id, nombre: FEDERACIONES[id] }));

/**
 * La nacional es una por país. Sólo está escrito el nombre de la argentina: el
 * de las demás se agrega cuando se confirme, no se inventa.
 */
export const nombreNacional = (pais: string, tx: Tx = txEs) =>
  pais === "AR" ? FEDERACIONES.fae : tx("Federación nacional de {0}", tx(nombrePais(pais)));

/** Nombre corto, para las insignias donde no entra el completo. */
/**
 * Página oficial de cada federación.
 *
 * Sólo están las dos que aparecen en los propios datos del calendario. Las
 * demás quedan sin link a propósito: mandar a alguien a una dirección
 * inventada es peor que no darle ninguna.
 */
export const SITIO_FEDERACION: Record<string, string> = {
  fae: "https://www.esgrima-fae.com.ar/",
  fecba: "https://fecba.org/",
};

export const FEDERACION_CORTA: Record<string, string> = {
  fae: "FAE",
  fecba: "FECBA",
  cordoba: "Córdoba",
  santafe: "Santa Fe",
  mendoza: "Mendoza",
  fueguina: "Fueguina",
  internacional: "Internacional",
};

const COLORES: Record<string, string> = {
  fae: "bg-acento-suave text-acento",
  fecba: "bg-precio/15 text-precio",
  internacional: "bg-fondo-sutil text-texto-suave",
};

const PUNTOS: Record<string, string> = {
  fae: "var(--acento)",
  fecba: "var(--precio)",
  internacional: "var(--texto-suave)",
};

/** Etiqueta del organizador: la federación, o el nombre del club. */
export function nombreOrganizador(
  federacion?: string | null,
  club?: string | null,
  tx: Tx = txEs,
): string {
  if (club) return club;
  if (federacion) return tx(FEDERACION_CORTA[federacion] ?? federacion);
  return tx("Sin organizador");
}

export function colorFederacion(f?: string | null): string {
  return (f && COLORES[f]) || "bg-fondo-sutil text-texto-suave";
}

export function colorBarra(f?: string | null): string {
  return (f && PUNTOS[f]) || "var(--texto-suave)";
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/**
 * Las fechas vienen como 'YYYY-MM-DD' y se parsean a mano.
 *
 * `new Date('2026-03-14')` las interpreta como UTC y en Argentina las corre un
 * día para atrás: un torneo del 14 se muestra el 13. Es un clásico y sólo se
 * nota cuando alguien llega un día tarde.
 */
export function partes(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return { anio: a, mes: m - 1, dia: d };
}

export function aFecha(iso: string): Date {
  const { anio, mes, dia } = partes(iso);
  return new Date(anio, mes, dia);
}

export function mesDe(iso: string, tx: Tx = txEs): string {
  const { anio, mes } = partes(iso);
  return tx("{0} de {1}", tx(MESES[mes]), anio);
}

export function claveMes(iso: string): string {
  return iso.slice(0, 7);
}

/** "14 de marzo" o "24 de febrero al 1 de marzo". */
export function rangoDeFechas(inicio: string, fin?: string | null, tx: Tx = txEs): string {
  const i = partes(inicio);
  const mesI = tx(MESES[i.mes]);
  if (!fin || fin === inicio) return tx("{0} de {1}", i.dia, mesI);

  const f = partes(fin);
  return i.mes === f.mes
    ? tx("{0} al {1} de {2}", i.dia, f.dia, mesI)
    : tx("{0} de {1} al {2} de {3}", i.dia, mesI, f.dia, tx(MESES[f.mes]));
}

export function diasHasta(iso: string): number {
  const objetivo = aFecha(iso);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((objetivo.getTime() - hoy.getTime()) / 86_400_000);
}

/** "hace 3 días", para que se vea qué tan fresca es la información. */
export function haceCuanto(iso: string, tx: Tx = txEs): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return tx("hoy");
  if (dias === 1) return tx("ayer");
  if (dias < 30) return tx("hace {0} días", dias);
  const meses = Math.floor(dias / 30);
  return meses === 1 ? tx("hace un mes") : tx("hace {0} meses", meses);
}

/* ─────────────────── Contacto para inscribirse ─────────────────── */

export type Contacto =
  | { tipo: "link"; href: string; texto: string }
  | { tipo: "mail"; href: string; texto: string }
  | { tipo: "whatsapp"; href: string; texto: string }
  | null;

/**
 * Decide qué hacer con el contacto según lo que sea.
 *
 * El campo es uno solo porque para quien carga el torneo también es uno solo:
 * "dónde anotarse". Pegue un link, un mail o un teléfono, la app resuelve.
 */
export function interpretarContacto(valor?: string | null, tx: Tx = txEs): Contacto {
  if (!valor) return null;
  const v = valor.trim();

  if (/^https?:\/\//i.test(v)) {
    return { tipo: "link", href: v, texto: tx("Anotarse") };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    return { tipo: "mail", href: `mailto:${v}`, texto: tx("Escribir a {0}", v) };
  }

  const digitos = v.replace(/\D/g, "");
  if (digitos.length >= 8) {
    // Mismo criterio que en el resto de la app: Argentina móvil es 54 9 + 10.
    let d = digitos;
    if (d.startsWith("54")) d = d.slice(2);
    if (d.length > 10 && d.startsWith("9")) d = d.slice(1);
    if (d.startsWith("0")) d = d.slice(1);
    if (d.length > 10) {
      for (const i of [2, 3, 4]) {
        if (d.slice(i, i + 2) === "15" && d.length - 2 === 10) {
          d = d.slice(0, i) + d.slice(i + 2);
          break;
        }
      }
    }
    return {
      tipo: "whatsapp",
      href: `https://wa.me/549${d}`,
      texto: tx("Escribir por WhatsApp al {0}", v),
    };
  }

  // No parece ninguna de las tres: se muestra tal cual, sin inventar una acción.
  return null;
}

export type Categoria = {
  id: string;
  federacion: string;
  nombre: string;
  edad_desde: number | null;
  edad_hasta: number | null;
};

/**
 * Cómo se lee el rango de edad de una categoría.
 *
 * Es sólo para explicar de qué se trata: cada torneo aclara en su circular
 * cómo se cuenta la edad ese año, así que acá no se valida nada con esto.
 */
export function rangoEdad(desde: number | null, hasta: number | null, tx: Tx = txEs): string {
  if (desde !== null && hasta !== null) return tx("{0} a {1} años", desde, hasta);
  if (desde !== null) return tx("{0} años en adelante", desde);
  if (hasta !== null) return tx("hasta {0} años", hasta);
  return "";
}

/** Agrupa por federación, en el orden en que se muestran las federaciones. */
export function categoriasPorFederacion(
  categorias: Categoria[],
): [string, Categoria[]][] {
  const grupos = new Map<string, Categoria[]>();
  for (const c of categorias) {
    grupos.set(c.federacion, [...(grupos.get(c.federacion) ?? []), c]);
  }
  return Object.keys(FEDERACIONES)
    .filter((f) => grupos.has(f))
    .map((f) => [f, grupos.get(f)!] as [string, Categoria[]]);
}
