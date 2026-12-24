import { mostrarTalle } from "./agrupar.ts";
import { ARMAS, metaTipo, type Arma, type Categoria } from "./taxonomy.ts";

/**
 * El título que se arma solo con lo que ya se eligió.
 *
 * Los tramos van separados por raya porque así los lee `tituloBase` para
 * juntar talles: si cambia el formato acá, hay que cambiarlo allá.
 * Devuelve "" cuando lo elegido no alcanza para decir qué es ("Otro").
 */
export function tituloAutomatico(p: {
  categoria: string;
  tipo: string;
  armas: string[];
  talle: string;
  mano: string;
  marca: string;
}): string {
  const meta = metaTipo(p.categoria as Categoria, p.tipo);
  if (!meta || p.tipo.startsWith("otro")) return "";

  const arma = p.armas.length === 1 ? ARMAS[p.armas[0] as Arma] : null;
  // "Punta / botón" y "Hoja (lámina)" explican; en un título, sobra.
  const nombre = meta.label.split(/ \/ | \(/)[0];
  const que =
    p.tipo === "completa" && arma
      ? arma
      : arma && meta.armas.length > 1
        ? `${nombre} de ${arma.toLowerCase()}`
        : nombre;

  return [
    que,
    p.marca.trim(),
    meta.talle && meta.talle !== "cable" && p.talle && `talle ${mostrarTalle(p.talle)}`,
    meta.mano && (p.mano === "diestro" || p.mano === "zurdo") && p.mano,
  ]
    .filter(Boolean)
    .join(" — ")
    .slice(0, 90);
}

/**
 * El precio como lo escribe la gente, en un número con punto decimal.
 *
 * Acá el punto separa miles: "150.000" son ciento cincuenta mil, y leído como
 * decimal se publicaba a $150. Un separador seguido de tres cifras justas es
 * de miles; cualquier otro, decimal. Devuelve "" si no se entiende.
 */
export function normalizarMonto(crudo: string): string {
  const limpio = crudo
    .replace(/[^\d.,]/g, "")
    .replace(/[.,](?=\d{3}(?:[.,]|$))/g, "")
    .replace(",", ".");
  const n = Number(limpio);
  return limpio && Number.isFinite(n) && n > 0 ? String(n) : "";
}
