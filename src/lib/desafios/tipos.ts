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

export type SalaLista = { id: string; nombre: string; barrio: string | null; direccion: string | null; zona: string | null };

/** Puntos para estar en cada nivel (índice 0 = nivel 1). Igual que `d_nivel` en la base. */
export const UMBRALES = [0, 10, 22, 35, 50, 67, 87, 110, 137, 168] as const;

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
