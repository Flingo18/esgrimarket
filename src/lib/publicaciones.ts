import { crearClienteServidor } from "@/lib/supabase/server";

import { agrupar, type Agrupable } from "./agrupar";
import type { Lugar } from "./ubicacion";
import type { Arma, Categoria, Mano } from "./taxonomy";

export type Filtros = {
  texto?: string;
  categoria?: Categoria;
  arma?: Arma;
  mano?: Mano;
  /** Ya resuelto contra lo publicado: ver `escrituras`. */
  lugar?: { pais?: string; zonas: string[] | null; barrios: string[] | null };
  electrica?: boolean;
  orden?: "reciente" | "barato" | "caro";
};

/** Lo que necesita una tarjeta del listado. Se piden sólo esas columnas: no
 *  tiene sentido traer la descripción entera de 40 publicaciones. */
const COLUMNAS_TARJETA =
  "id, autor_id, titulo, empunadura, nivel_proteccion, categoria, tipo, armas_compatibles, es_electrica, talle, mano, " +
  "marca, estado, moneda_base, monto, pais, zonas, barrio, es_oficial, unidades, creado_en, " +
  // `inner`: sin foto no se publica, tampoco para quien la cargó.
  "fotos!inner(path, orden)";

export type PublicacionListada = {
  id: string;
  autor_id: string;
  empunadura: string | null;
  nivel_proteccion: string | null;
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
  monto: number;
  pais: string;
  zonas: string[];
  barrio: string | null;
  es_oficial: boolean;
  unidades: number;
  creado_en: string;
  fotos: { path: string; orden: number }[];
};

/** Con la lista llena no se sabe qué quedó afuera: ahí no se anuncian huecos. */
export const LIMITE_LISTADO = 60;

/** Devuelve `null` si la consulta falló: no es lo mismo que "no hay nada". */
export async function listarPublicaciones(
  filtros: Filtros,
): Promise<PublicacionListada[] | null> {
  const supabase = await crearClienteServidor();

  // La RLS limita a lo vigente para quien visita, pero cada uno ve además lo
  // suyo vendido o vencido, y un admin ve todo. Este listado es el público:
  // sin repetirlo acá, un guante ya vendido taparía el hueco del guante.
  let q = supabase
    .from("publicaciones")
    .select(COLUMNAS_TARJETA)
    .eq("situacion", "activa")
    .gt("vence_en", new Date().toISOString());

  if (filtros.categoria) q = q.eq("categoria", filtros.categoria);
  // `null` también entra: el formulario pregunta la mano sólo cuando importa,
  // así que una careta o un cable no la traen y le sirven a cualquiera.
  if (filtros.mano) q = q.or(`mano.is.null,mano.in.(${filtros.mano},indistinto)`);
  // `overlaps` sobre el arreglo: trae todo lo que se entregue en esa zona,
  // aunque además se entregue en otras.
  if (filtros.lugar?.pais) q = q.eq("pais", filtros.lugar.pais);
  if (filtros.lugar?.zonas) q = q.overlaps("zonas", filtros.lugar.zonas);
  if (filtros.lugar?.barrios) q = q.in("barrio", filtros.lugar.barrios);
  if (filtros.electrica !== undefined) q = q.eq("es_electrica", filtros.electrica);

  // `contains` sobre el arreglo: trae todo lo compatible con esa arma, así
  // una chaqueta blanca aparece filtrando por florete, espada o sable.
  if (filtros.arma) q = q.contains("armas_compatibles", [filtros.arma]);

  if (filtros.texto) {
    const consulta = filtros.texto
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p.replace(/[^\p{L}\p{N}]/gu, ""))
      .filter(Boolean)
      .join(" & ");
    if (consulta) q = q.textSearch("busqueda", consulta, { config: "spanish" });
  }

  if (filtros.orden === "barato") q = q.order("monto", { ascending: true });
  else if (filtros.orden === "caro") q = q.order("monto", { ascending: false });
  else q = q.order("creado_en", { ascending: false });

  const { data, error } = await q.limit(LIMITE_LISTADO);

  if (error) {
    console.error("Error listando publicaciones:", error.message);
    return null;
  }

  const lista = (data ?? []) as unknown as PublicacionListada[];

  // Si la persona eligió un orden, es porque quiere ese orden: meterle algo
  // arriba a la fuerza sería contestarle otra cosa de la que preguntó.
  if (filtros.orden) return lista;

  return conDestacadas(lista);
}

export type PublicacionEnMapa = PublicacionListada & {
  lat_aprox: number | null;
  lng_aprox: number | null;
  salas: { lat: number | null; lng: number | null } | null;
};

/**
 * Lo que se puede dibujar en el mapa: tiene una zona propia o se entrega en una
 * sala. Se filtra después, en memoria, para poder decir cuántas hay de cada cosa.
 */
export async function listarParaMapa(): Promise<PublicacionEnMapa[]> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("publicaciones")
    .select(`${COLUMNAS_TARJETA}, lat_aprox, lng_aprox, salas(lat, lng)`)
    // Igual que en el listado: la RLS le deja ver a un admin lo vendido.
    .eq("situacion", "activa")
    .gt("vence_en", new Date().toISOString())
    .or("lat_aprox.not.is.null,sala_entrega_id.not.is.null")
    .order("creado_en", { ascending: false })
    .limit(1000);
  if (error) console.error("Error listando el mapa:", error.message);
  return (data ?? []) as unknown as PublicacionEnMapa[];
}

/** Dónde está todo lo que se puede ver, para armar el filtro por lugar. */
export async function listarLugares(): Promise<Lugar[]> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("publicaciones")
    .select("pais, zonas, barrio, fotos!inner(orden)")
    .eq("situacion", "activa")
    .gt("vence_en", new Date().toISOString())
    .limit(1000);
  if (error) console.error("Error listando lugares:", error.message);
  return data ?? [];
}

/** Cuántas publicaciones propias van arriba de todo. */
const DESTACADAS = 3;

/**
 * Sube unas pocas publicaciones propias al principio.
 *
 * Antes subían todas, y con 37 de 41 marcadas eso dejaba lo de la comunidad
 * siempre al final — que es lo contrario de lo que tiene que hacer un lugar
 * hecho para la comunidad.
 *
 * Las tres cambian cada día: si fueran siempre las mismas, esas tres se
 * llevarían todas las visitas y el resto del catálogo no lo vería nadie. El
 * día como semilla mantiene la lista quieta mientras alguien la mira y la
 * mueve de un día para el otro.
 */
function conDestacadas(lista: PublicacionListada[]): PublicacionListada[] {
  const propias = lista.filter((p) => p.es_oficial);
  if (propias.length === 0) return lista;

  const dia = Math.floor(Date.now() / 86_400_000);
  const desde = dia % propias.length;
  const elegidas = Array.from(
    { length: Math.min(DESTACADAS, propias.length) },
    (_, i) => propias[(desde + i) % propias.length],
  );

  const arriba = new Set(elegidas.map((p) => p.id));
  return [...elegidas, ...lista.filter((p) => !arriba.has(p.id))];
}

/** Los otros talles y manos de lo mismo, incluida la propia publicación. */
export async function listarVariantes(p: Agrupable): Promise<PublicacionListada[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("publicaciones")
    .select(COLUMNAS_TARJETA)
    .eq("autor_id", p.autor_id)
    .eq("categoria", p.categoria)
    .eq("tipo", p.tipo)
    .eq("situacion", "activa")
    .gt("vence_en", new Date().toISOString())
    .limit(LIMITE_LISTADO);

  const lista = (data ?? []) as unknown as PublicacionListada[];
  return agrupar(lista).find((g) => g.some((x) => x.id === p.id)) ?? [];
}

export { urlFoto } from "./fotos";
