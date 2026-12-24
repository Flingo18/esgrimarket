/**
 * Las reglas del asalto a 15 (reloj, marcador y tarjetas), sin pantalla: las
 * mismas de la app de la sala, sin poderes. Todo es puro; la hora se pasa.
 */
import type { Motivo } from "./tipos";

export const TOQUES = 15;
export const PERIODOS = 3;
export const PERIODO_MS = 180_000;
export const DESCANSO_MS = 60_000;

export type L = 0 | 1;
export type Tarjetas = { amarillas: number; rojas: number; negra: boolean };
export type Evento = { cuando: string; reloj: string; tipo: string; lado: L | null; marcador: string };
export type Asalto = {
  periodo: number;
  /** Milisegundos que quedaban en `desde` (o ahora, si está parado). */
  restante: number;
  corriendo: boolean;
  desde: number | null;
  marcador: [number, number];
  tarjetas: [Tarjetas, Tarjetas];
  descanso: boolean;
  extra: { prioridad: L } | null;
  fin: { ganador: L; motivo: Motivo } | null;
  registro: Evento[];
};

export const nuevoAsalto = (): Asalto => ({
  periodo: 1,
  restante: PERIODO_MS,
  corriendo: false,
  desde: null,
  marcador: [0, 0],
  tarjetas: [
    { amarillas: 0, rojas: 0, negra: false },
    { amarillas: 0, rojas: 0, negra: false },
  ],
  descanso: false,
  extra: null,
  fin: null,
  registro: [],
});

export const otro = (l: L): L => (l === 0 ? 1 : 0);
export const tanteo = (m: [number, number]) => `${m[0]}-${m[1]}`;

export function reloj(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const quedan = (a: Asalto, ahora: number) =>
  a.corriendo && a.desde !== null ? Math.max(0, a.restante - (ahora - a.desde)) : a.restante;

const parar = (a: Asalto, ahora: number): Asalto => ({ ...a, restante: quedan(a, ahora), corriendo: false, desde: null });

const anotar = (a: Asalto, tipo: string, lado: L | null, ahora: number): Asalto => ({
  ...a,
  registro: [
    ...a.registro,
    { cuando: a.extra ? "+1" : a.descanso ? "–" : `P${a.periodo}`, reloj: reloj(quedan(a, ahora)), tipo, lado, marcador: tanteo(a.marcador) },
  ],
});

function sumar(a: Asalto, l: L, n: number): Asalto {
  const m: [number, number] = [...a.marcador];
  m[l] = Math.min(TOQUES, Math.max(0, m[l] + n));
  return { ...a, marcador: m };
}

const terminar = (a: Asalto, ganador: L, motivo: Motivo, ahora: number): Asalto =>
  anotar({ ...parar(a, ahora), fin: { ganador, motivo } }, "gana", ganador, ahora);

/** ¿Alguien llegó a 15, o tocó en el minuto extra? */
function revisar(a: Asalto, ahora: number): Asalto {
  const [x, y] = a.marcador;
  if (x >= TOQUES || y >= TOQUES) return terminar(a, x > y ? 0 : 1, "toques", ahora);
  if (a.extra && x !== y) return terminar(a, x > y ? 0 : 1, "tiempo", ahora);
  return a;
}

export function toque(a: Asalto, l: L, ahora: number): Asalto {
  if (a.fin) return a;
  // Como en la pista: el toque para el reloj.
  const y = a.descanso ? a : parar(a, ahora);
  return revisar(anotar(sumar(y, l, 1), "toque", l, ahora), ahora);
}

export function quitar(a: Asalto, l: L, ahora: number): Asalto {
  if (a.fin || a.marcador[l] === 0) return a;
  return anotar(sumar(a, l, -1), "quita", l, ahora);
}

export function tarjeta(a: Asalto, l: L, tipo: "amarilla" | "roja" | "negra", ahora: number): Asalto {
  if (a.fin) return a;
  const t = [...a.tarjetas] as [Tarjetas, Tarjetas];
  if (tipo === "negra") {
    t[l] = { ...t[l], negra: true };
    return terminar(anotar({ ...a, tarjetas: t }, "negra", l, ahora), otro(l), "tarjeta_negra", ahora);
  }
  // Después de una amarilla o una roja, la siguiente ya es roja.
  const esRoja = tipo === "roja" || t[l].amarillas > 0 || t[l].rojas > 0;
  t[l] = esRoja ? { ...t[l], rojas: t[l].rojas + 1 } : { ...t[l], amarillas: 1 };
  if (!esRoja) return anotar({ ...a, tarjetas: t }, "amarilla", l, ahora);
  return revisar(anotar(sumar({ ...a, tarjetas: t }, otro(l), 1), "roja", l, ahora), ahora);
}

export const arrancarOParar = (a: Asalto, ahora: number): Asalto =>
  a.fin || quedan(a, ahora) <= 0 ? a : a.corriendo ? parar(a, ahora) : { ...a, corriendo: true, desde: ahora };

export const topeReloj = (a: Asalto) => (a.extra || a.descanso ? DESCANSO_MS : PERIODO_MS);

/** Corrige el reloj de a un minuto. Nunca lo deja en cero. */
export function ajustar(a: Asalto, minutos: 1 | -1, ahora: number): Asalto {
  const hay = quedan(a, ahora);
  const nuevo = Math.min(topeReloj(a), hay + minutos * 60_000);
  if (a.fin || nuevo <= 0 || nuevo === hay) return a;
  return anotar({ ...a, restante: nuevo, desde: a.corriendo ? ahora : null }, minutos > 0 ? "mas" : "menos", null, ahora);
}

export const seguir = (a: Asalto): Asalto =>
  a.descanso ? { ...a, descanso: false, periodo: a.periodo + 1, restante: PERIODO_MS, corriendo: false, desde: null } : a;

/** Terminó el tiempo reglamentario empatado: se sortea la prioridad. */
export const esperaExtra = (a: Asalto, ahora: number) =>
  !a.fin && !a.extra && !a.descanso && a.periodo === PERIODOS && quedan(a, ahora) <= 0 && a.marcador[0] === a.marcador[1];

export function minutoExtra(a: Asalto, prioridad: L, ahora: number): Asalto {
  if (!esperaExtra(a, ahora)) return a;
  return anotar({ ...a, extra: { prioridad }, restante: DESCANSO_MS, corriendo: false, desde: null }, "extra", prioridad, ahora);
}

/** Se llama seguido mientras corre: cuando el reloj llega a cero, decide qué sigue. */
export function tic(a: Asalto, ahora: number): Asalto {
  if (!a.corriendo || a.desde === null || quedan(a, ahora) > 0) return a;
  // Cuándo llegó a cero de verdad (el celular pudo estar bloqueado).
  const cero = a.desde + a.restante;
  const p = parar(a, ahora);
  if (a.descanso) return seguir(p);
  if (a.extra) return terminar(anotar(p, "tiempo", null, ahora), a.extra.prioridad, "prioridad", ahora);
  if (a.periodo < PERIODOS) {
    return { ...anotar(p, "periodo", null, ahora), descanso: true, restante: DESCANSO_MS, corriendo: true, desde: cero };
  }
  const y = anotar(p, "tiempo", null, ahora);
  const [r, d] = a.marcador;
  return r === d ? y : terminar(y, r > d ? 0 : 1, "tiempo", ahora);
}
