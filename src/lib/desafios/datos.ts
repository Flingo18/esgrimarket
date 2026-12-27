import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { etiquetaUbicacion } from "@/lib/geo";
import { nombrePais } from "@/lib/paises";
import { crearClienteServidor } from "@/lib/supabase/server";

import { salaBuscable } from "./buscar-salas";
import { falla, type Resultado } from "./resultado";
import type { MisDesafios, SalaLista } from "./tipos";

/**
 * Las tablas de los desafíos no se leen directo: todo pasa por funciones de la
 * base que chequean de quién es cada cosa. No figuran en `database.types.ts`,
 * por eso el cliente va sin tipos y cada llamada dice qué forma espera.
 */
export async function rpc(fn: string, args: Record<string, unknown> = {}) {
  const supabase = (await crearClienteServidor()) as unknown as SupabaseClient;
  return supabase.rpc(fn, args);
}

/** Llama a una función de lectura. Si falla, corta. */
export async function leer<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.code} ${error.message}`);
  return data as T;
}

/** Los mensajes propios de la base ya vienen escritos para la persona; el resto no se muestra crudo. */
export function mensajeDeError(e: { code?: string; message?: string }): string {
  if (e.code === "P0001" && e.message) return e.message;
  if (e.code === "42501") return "No tenés permiso para hacer esto.";
  if (["23514", "22P02", "22007", "22008"].includes(e.code ?? "")) return "Algún dato no tiene un formato válido.";
  console.error("Error en desafíos:", e.code, e.message);
  return "No se pudo guardar. Probá de nuevo.";
}

/** Llama a una función que escribe. null = salió bien. */
export async function escribir(fn: string, args: Record<string, unknown>): Promise<Resultado> {
  const { error } = await rpc(fn, args);
  return error ? falla(mensajeDeError(error)) : null;
}

export const usuarioActual = cache(async () => {
  const supabase = await crearClienteServidor();
  return (await supabase.auth.getUser()).data.user;
});

export async function requerirUsuario() {
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?next=/desafios");
  return user;
}

/** 404 y no "no tenés permiso", como el resto de la administración. */
export async function requerirAdmin(): Promise<void> {
  await requerirUsuario();
  if (!(await leer<boolean>("es_admin"))) notFound();
}

export const misDesafios = cache(async (): Promise<MisDesafios> => {
  await requerirUsuario();
  return leer<MisDesafios>("mis_desafios");
});

/** Para las páginas que necesitan un esgrimista ya registrado. */
export async function requerirCompetidor(): Promise<MisDesafios> {
  const m = await misDesafios();
  if (m.competidores.length === 0) redirect("/desafios/registro");
  return m;
}

/** Las del mapa. RLS suma las que propuso esta persona y esperan aprobación. */
export async function listaSalas(): Promise<SalaLista[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("salas").select("id, nombre, barrio, direccion, pais, zona").neq("situacion", "rechazada").order("nombre");
  return data ?? [];
}

export const opcionesDeSala = (salas: SalaLista[]) =>
  salas.map((s) => ({ valor: s.id, texto: s.barrio ? `${s.nombre} — ${s.barrio}` : s.nombre }));

/** Para el buscador del registro y del perfil. */
export const salasBuscables = (salas: SalaLista[]) =>
  salas.map((s) => salaBuscable({ ...s, provincia: s.zona, zona: s.pais !== "AR" ? nombrePais(s.pais) : s.zona === "caba" ? "CABA" : s.zona && etiquetaUbicacion(s.zona) }));

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const esUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
