"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { avisarAlRival, type TipoAviso } from "@/lib/desafios/avisar";
import { escribir, esUuid, mensajeDeError, requerirUsuario, rpc } from "@/lib/desafios/datos";
import { ARMAS, ETIQUETAS, MOTIVOS, MOTIVOS_REPORTE } from "@/lib/desafios/tipos";
import { textosActuales, traductor } from "@/lib/idioma/servidor";
import { esPais, normalizarTelefono, PAIS_POR_DEFECTO } from "@/lib/whatsapp";
import { falla, ok, type Resultado } from "@/lib/desafios/resultado";

/*
 * Los permisos y las reglas los valida la base con la sesión de la persona:
 * acá solo se leen los formularios.
 */
const texto = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
const listado = <T extends string>(f: FormData, k: string, validos: readonly T[]) =>
  f.getAll(k).filter((x): x is T => validos.includes(x as T));

const leerSala = (f: FormData) => ({ p_sala: esUuid(texto(f, "sala")) ? texto(f, "sala") : null });
const leerTelefono = (f: FormData) => {
  const pais = f.get("pais");
  return normalizarTelefono(texto(f, "telefono", 40), esPais(pais) ? pais : PAIS_POR_DEFECTO);
};

export async function registrar(_prev: Resultado, f: FormData): Promise<Resultado> {
  await requerirUsuario();
  const t = await textosActuales();
  const tr = t.desafios.registro;
  const menor = f.get("para") === "menor";
  const armas = listado(f, "armas", ARMAS);
  const telefono = leerTelefono(f);
  const nacimiento = texto(f, "nacimiento");
  const campos: Record<string, string> = {};
  if (!texto(f, "nombre")) campos.nombre = tr.faltaNombre;
  if (!texto(f, "apellido")) campos.apellido = tr.faltaApellido;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nacimiento)) campos.nacimiento = tr.faltaFecha;
  if (armas.length === 0) campos.armas = tr.faltaArma;
  if (menor && texto(f, "adulto").length < 2) campos.adulto = tr.faltaAdulto;
  if (!telefono.ok) campos.telefono = (await traductor())(telefono.error);
  if (!f.get("acepta")) campos.acepta = tr.faltaAprobar;
  if (!telefono.ok || Object.keys(campos).length) return falla(t.comun.revisaDatos, campos);

  const r = await escribir("registrar_competidor", {
    p_para_menor: menor,
    p_nombre: texto(f, "nombre", 60),
    p_apellido: texto(f, "apellido", 60),
    p_nacimiento: nacimiento,
    p_armas: armas,
    ...leerSala(f),
    p_adulto_nombre: texto(f, "adulto") || null,
    p_telefono: telefono.e164, p_telefono_visible: telefono.visible,
    p_acepta: true,
  });
  if (r) return r;
  redirect("/desafios");
}

export async function guardarPerfil(id: string, _prev: Resultado, f: FormData): Promise<Resultado> {
  const t = await textosActuales();
  const armas = listado(f, "armas", ARMAS);
  const telefono = leerTelefono(f);
  const campos: Record<string, string> = {};
  if (armas.length === 0) campos.armas = t.desafios.registro.faltaArma;
  if (!telefono.ok) campos.telefono = (await traductor())(telefono.error);
  if (!telefono.ok || Object.keys(campos).length) return falla(t.comun.revisaDatos, campos);
  const r = await escribir("editar_competidor", { p_id: id, p_armas: armas, ...leerSala(f), p_telefono: telefono.e164, p_telefono_visible: telefono.visible });
  if (r) return r;
  revalidatePath("/desafios", "layout");
  return ok(t.desafios.perfil.guardado);
}

export async function darDeBaja(id: string): Promise<Resultado> {
  const r = await escribir("baja_competidor", { p_id: id });
  if (r) return r;
  revalidatePath("/desafios", "layout");
  return ok((await textosActuales()).desafios.perfil.dadoDeBaja);
}

export async function desafiar(yo: string, rival: string, arma: string): Promise<Resultado> {
  const user = await requerirUsuario();
  const { data, error } = await rpc("crear_desafio", { p_yo: yo, p_rival: rival, p_arma: arma });
  if (error) return falla(mensajeDeError(error));
  avisarAlRival(data as string, user.id, "nuevo");
  redirect(`/desafios/${data}`);
}

/** Una acción sobre un desafío, y el aviso al rival si salió bien. */
async function sobre(id: string, fn: string, args: Record<string, unknown>, aviso?: TipoAviso): Promise<Resultado> {
  const user = await requerirUsuario();
  const r = await escribir(fn, { p_id: id, ...args });
  revalidatePath("/desafios", "layout");
  if (r) return r;
  if (aviso) avisarAlRival(id, user.id, aviso);
  return ok();
}

export async function responder(id: string, acepta: boolean): Promise<Resultado> {
  return sobre(id, "responder_desafio", { p_acepta: acepta }, acepta ? "aceptado" : "rechazado");
}

export async function cancelar(id: string): Promise<Resultado> {
  return sobre(id, "cancelar_desafio", {}, "cancelado");
}

export async function confirmarResultado(id: string, coincide: boolean): Promise<Resultado> {
  return sobre(id, "responder_resultado", { p_coincide: coincide }, coincide ? "confirmado" : "disputa");
}

export async function informar(id: string, _prev: Resultado, f: FormData): Promise<Resultado> {
  const numero = (k: string) => (/^\d{1,2}$/.test(texto(f, k)) ? Number(texto(f, k)) : null);
  let registro: string[] = [];
  try {
    const x: unknown = JSON.parse(String(f.get("registro") ?? "[]"));
    if (Array.isArray(x)) registro = x.filter((s): s is string => typeof s === "string").slice(0, 200);
  } catch {
    // Sin registro: el resultado vale igual.
  }
  const motivo = texto(f, "motivo");
  return sobre(
    id,
    "informar_resultado",
    {
      p_ganador: texto(f, "ganador"),
      p_toques_retador: numero("toques_retador"),
      p_toques_desafiado: numero("toques_desafiado"),
      p_motivo: MOTIVOS.find((m) => m === motivo) ?? null,
      p_registro: registro,
      p_fecha: texto(f, "fecha") || null,
    },
    "informado",
  );
}

export async function resenar(id: string, _prev: Resultado, f: FormData): Promise<Resultado> {
  const estrellas = Number(f.get("estrellas"));
  if (!(estrellas >= 1 && estrellas <= 5)) return falla((await textosActuales()).desafios.detalle.faltaEstrellas);
  return sobre(id, "resenar_rival", { p_estrellas: estrellas, p_etiquetas: listado(f, "etiquetas", ETIQUETAS) });
}

export async function reportar(yo: string, sobreId: string, _prev: Resultado, f: FormData): Promise<Resultado> {
  const motivo = MOTIVOS_REPORTE.find((m) => m === f.get("motivo")) ?? "otro";
  const r = await escribir("reportar_competidor", { p_yo: yo, p_id: sobreId, p_motivo: motivo });
  if (r) return r;
  revalidatePath("/desafios", "layout");
  return ok((await textosActuales()).desafios.perfilRival.reportado);
}
