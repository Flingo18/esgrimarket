/** Una sala lista para el buscador. `buscar` ya viene en minúsculas y sin acentos. */
export type SalaBuscable = { id: string; nombre: string; lugar: string; buscar: string };

export const simplificar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "Club Universitario de Buenos Aires" → "cuba": así las nombra la gente. */
const iniciales = (nombre: string) =>
  simplificar(nombre)
    .split(" ")
    .filter((p) => !["de", "del", "la", "y", "e"].includes(p))
    .map((p) => p[0])
    .join("");

export function salaBuscable(s: { id: string; nombre: string; barrio: string | null; direccion: string | null; zona: string | null }): SalaBuscable {
  const barrio = s.barrio && !simplificar(s.direccion ?? "").includes(simplificar(s.barrio)) ? s.barrio : null;
  return {
    id: s.id,
    nombre: s.nombre,
    lugar: [s.direccion, barrio].filter(Boolean).join(", ") || (s.zona ?? ""),
    buscar: simplificar([s.nombre, iniciales(s.nombre), s.barrio, s.direccion, s.zona].filter(Boolean).join(" ")),
  };
}

/** Tienen que estar todas las palabras, en cualquier orden. Primero las que coinciden por el nombre. */
export function buscarSalas(salas: SalaBuscable[], texto: string): SalaBuscable[] {
  const q = simplificar(texto);
  if (!q) return salas;
  const palabras = q.split(" ");
  const puesto = (s: SalaBuscable) => {
    const n = simplificar(s.nombre);
    return n.startsWith(q) ? 0 : n.includes(q) ? 1 : palabras.every((p) => n.includes(p)) ? 2 : 3;
  };
  return salas.filter((s) => palabras.every((p) => s.buscar.includes(p))).sort((a, b) => puesto(a) - puesto(b));
}
