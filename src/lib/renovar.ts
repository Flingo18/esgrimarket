/** A los cuántos días se le pregunta a quien publicó si lo sigue vendiendo. */
export const DIAS_PARA_RENOVAR = 45;

/** Lo publicado o renovado antes de esta fecha ya necesita una respuesta. */
export function corteRenovar(ahora = Date.now()): string {
  return new Date(ahora - DIAS_PARA_RENOVAR * 86_400_000).toISOString();
}

/**
 * ¿Hay que preguntarle a quien la publicó si la renueva o la retira?
 *
 * Las oficiales no entran: salen del stock de Notion y se bajan solas.
 */
export function hayQueRenovar(
  p: { situacion: string; es_oficial: boolean; creado_en: string; renovada_en: string | null },
  ahora = Date.now(),
): boolean {
  return (
    p.situacion === "activa" &&
    !p.es_oficial &&
    Date.parse(p.renovada_en ?? p.creado_en) < Date.parse(corteRenovar(ahora))
  );
}
