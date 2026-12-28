/** Formas que devuelven las funciones de la base (`supabase/desafios.sql`). */
export const ARMAS = ["florete", "espada", "sable"] as const;
export type Arma = (typeof ARMAS)[number];
export const esArma = (v: unknown): v is Arma => ARMAS.includes(v as Arma);

export type Lado = "retador" | "desafiado";
export const MOTIVOS = ["toques", "tiempo", "prioridad", "tarjeta_negra", "abandono"] as const;
export type Motivo = (typeof MOTIVOS)[number];
export const MOTIVOS_REPORTE = ["trato", "contacto_indebido", "resultado_falso", "datos_falsos", "otro"] as const;
export const ETIQUETAS = ["puntual", "respetuoso", "buen_nivel", "conoce_reglamento", "buena_onda"] as const;

export type Estado =
  | "pendiente" | "aceptado" | "informado" | "disputa" | "confirmado"
  | "rechazado" | "vencido" | "cancelado" | "anulado";

export type MarcaArma = { arma: Arma; puntos: number; nivel: number; ganados: number; perdidos: number };

export type Competidor = {
  id: string;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  categoria: number;
  a_cargo: boolean;
  aprobado_en: string | null;
  suspendido: boolean;
  sala_id: string | null;
  sala: string | null;
  sala_pendiente: boolean | null;
  armas: MarcaArma[];
};

export type Desafio = {
  id: string;
  arma: Arma;
  estado: Estado;
  vence_en: string;
  creado_en: string;
  /** De qué lado está el esgrimista de esta cuenta. */
  lado: Lado;
  yo_id: string;
  rival_id: string;
  /** null = se dio de baja. */
  rival: string | null;
  rival_sala: string | null;
  ganador: Lado | null;
  toques_retador: number | null;
  toques_desafiado: number | null;
  motivo: Motivo | null;
  fecha_asalto: string | null;
  informe_mio: boolean | null;
  puntos: number | null;
  suma: boolean | null;
};

export type DesafioCompleto = Desafio & {
  yo: string;
  registro: string[];
  si_gano: number;
  si_pierdo: number;
  contacto: { nombre: string; telefono: string; telefono_e164: string; es_responsable: boolean } | null;
  resena: { estrellas: number; etiquetas: string[] } | null;
};

export type MisDesafios = {
  cuenta: { nombre: string; telefono: string | null; telefono_e164: string | null } | null;
  competidores: Competidor[];
  desafios: Desafio[];
};

export type Rival = {
  id: string;
  nombre: string;
  sala: string | null;
  categoria: number;
  nivel: number;
  abierto: boolean;
  /** Falso con los Masters si uno es de Mayores: se ven, pero desafían ellos. */
  puede?: boolean;
  si_gano: number;
  si_pierdo: number;
};

export type PerfilRival = {
  id: string;
  nombre: string;
  sala: string | null;
  categoria: number;
  propio: boolean;
  bloqueado: boolean;
  puedo_desafiar: boolean;
  armas_en_comun: Arma[];
  armas: MarcaArma[];
  resenas: number;
  estrellas: number | null;
  etiquetas: Record<string, number>;
};

export type FilaRanking = {
  id: string;
  nombre: string;
  sala: string | null;
  armas: Arma[];
  puntos: number;
  ganados: number;
  perdidos: number;
  toques: number;
  nivel: number | null;
  posicion: number;
  mio: boolean;
};

export type FilaRankingSalas = {
  id: string;
  nombre: string;
  puntos: number;
  ganados: number;
  asaltos: number;
  /** Cuántos de la sala tiraron contra otra. */
  esgrimistas: number;
  posicion: number;
  mia: boolean;
};

/** Un país o una federación: la suma de los puntos de sus salas. */
export type FilaRankingGrupos = {
  /** El código del país o el id de la federación. */
  id: string;
  puntos: number;
  ganados: number;
  /** Cuántas de sus salas ya sumaron. */
  salas: number;
  posicion: number;
  mia: boolean;
};

export type SalaLista = { id: string; nombre: string; barrio: string | null; direccion: string | null; pais: string; zona: string | null };

/** Puntos para estar en cada nivel (índice 0 = nivel 1). Igual que `d_nivel` en la base. */
export const UMBRALES = [
  0, 2, 4, 6, 8, 10, 12, 15, 17, 20, 22, 25, 27, 30, 32, 35, 38, 41, 44, 47,
  50, 53, 57, 60, 64, 67, 71, 75, 79, 83, 87, 92, 96, 101, 105, 110, 115, 121, 126, 132,
  137, 143, 149, 156, 162, 168, 175, 182, 189, 196, 203, 210, 217, 225, 232, 239, 246, 254, 261, 269,
  276, 284, 291, 299, 306, 314, 322, 330, 337, 345, 353, 361, 369, 377, 385, 393, 401, 409, 418, 426,
  434, 442, 451, 459, 468, 476, 485, 493, 502, 510, 519, 528, 537, 545, 554, 563, 572, 581, 590, 599,
] as const;

/** El primer lunes en que una semana sin tirar resta. Igual que `d_inicio_semanal` en la base. */
export const INICIO_SEMANAL = "2027-02-01";

/** El lunes de la semana de una fecha "2026-12-31". */
export function lunesDe(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** ¿Va a perder un punto el lunes que viene si no tira? `hoy` es la fecha de Argentina. */
export function enRiesgo(c: Competidor, desafios: Desafio[], hoy: string): boolean {
  const lunes = lunesDe(hoy);
  return (
    lunes >= INICIO_SEMANAL &&
    !c.suspendido &&
    c.armas.some((a) => a.puntos > 0) &&
    !desafios.some((d) => d.yo_id === c.id && d.estado === "confirmado" && d.fecha_asalto !== null && d.fecha_asalto >= lunes)
  );
}

/** Cuánto falta para el nivel siguiente; null en el máximo. */
export function faltaParaSubir(puntos: number): { faltan: number; nivel: number } | null {
  const i = UMBRALES.findIndex((u) => u > puntos);
  return i === -1 ? null : { faltan: UMBRALES[i] - puntos, nivel: i + 1 };
}

export const conSigno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** ¿Este desafío espera algo de esta cuenta? */
export const meToca = (d: Desafio) =>
  d.estado === "aceptado" || (d.estado === "pendiente" && d.lado === "desafiado") || (d.estado === "informado" && !d.informe_mio);

export const enEspera = (d: Desafio) =>
  d.estado === "disputa" || (d.estado === "pendiente" && d.lado === "retador") || (d.estado === "informado" && !!d.informe_mio);

/** El esgrimista elegido con `?como=`, o el primero que puede jugar. */
export const elegir = (cs: Competidor[], como?: string) => {
  const activos = cs.filter((c) => !c.suspendido);
  return activos.find((c) => c.id === como) ?? activos[0] ?? null;
};
