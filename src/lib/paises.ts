import { CENTRO_MAPA, ZOOM_INICIAL, type Punto } from "./geo.ts";

export type Encuadre = { centro: Punto; zoom: number };

type PaisSala = { nombre: string } & Encuadre;

const pais = (nombre: string, lat: number, lng: number, zoom: number): PaisSala => ({
  nombre,
  centro: { lat, lng },
  zoom,
});

/**
 * Los países donde se puede cargar una sala, con el encuadre del mapa.
 *
 * Argentina no abre centrada en el país sino en la sala de referencia: es una
 * decisión de Felipe (ver CENTRO_MAPA).
 */
export const PAISES_SALAS = {
  AR: { nombre: "Argentina", centro: CENTRO_MAPA, zoom: ZOOM_INICIAL },
  BO: pais("Bolivia", -16.7, -64.7, 5),
  BR: pais("Brasil", -15.5, -51.5, 4),
  CL: pais("Chile", -35.7, -71.3, 4),
  CO: pais("Colombia", 4.6, -73.5, 5),
  CR: pais("Costa Rica", 9.9, -84.1, 7),
  CU: pais("Cuba", 21.7, -79.5, 6),
  EC: pais("Ecuador", -1.5, -78.6, 6),
  SV: pais("El Salvador", 13.75, -88.9, 8),
  GT: pais("Guatemala", 15.6, -90.3, 7),
  HN: pais("Honduras", 14.8, -86.6, 7),
  MX: pais("México", 23.5, -102.3, 5),
  NI: pais("Nicaragua", 12.8, -85.1, 7),
  PA: pais("Panamá", 8.5, -80.1, 7),
  PY: pais("Paraguay", -23.4, -58.4, 6),
  PE: pais("Perú", -9.3, -75.2, 5),
  PR: pais("Puerto Rico", 18.2, -66.4, 8),
  DO: pais("República Dominicana", 18.8, -70.3, 7),
  UY: pais("Uruguay", -32.8, -56.0, 6),
  VE: pais("Venezuela", 7.2, -66.2, 5),
} as const satisfies Record<string, PaisSala>;

export type PaisSalaId = keyof typeof PAISES_SALAS;

export const TODOS = "todos";
export const ENCUADRE_TODOS: Encuadre = { centro: { lat: -15, lng: -70 }, zoom: 3 };

export const esPaisSala = (v: unknown): v is PaisSalaId =>
  typeof v === "string" && Object.hasOwn(PAISES_SALAS, v);

export const nombrePais = (id: string): string => (esPaisSala(id) ? PAISES_SALAS[id].nombre : id);

/** Para los desplegables: Argentina primero, el resto por orden alfabético. */
export const LISTA_PAISES = (Object.keys(PAISES_SALAS) as PaisSalaId[])
  .map((id) => ({ id, nombre: PAISES_SALAS[id].nombre }))
  .sort((a, b) => Number(b.id === "AR") - Number(a.id === "AR") || a.nombre.localeCompare(b.nombre, "es"));

/**
 * Qué país muestra el mapa: el que se eligió; si no, el de la conexión.
 *
 * `conexion` es el país que informa Vercel a partir de la IP: no se pide
 * permiso de ubicación ni se guarda. Desde fuera de Latinoamérica se ven todas,
 * y si no se sabe de dónde es (o en la computadora de desarrollo), Argentina.
 */
export function paisDelMapa(elegido: unknown, conexion: string | null): PaisSalaId | typeof TODOS {
  if (elegido === TODOS || esPaisSala(elegido)) return elegido;
  if (!conexion) return "AR";
  return esPaisSala(conexion) ? conexion : TODOS;
}
