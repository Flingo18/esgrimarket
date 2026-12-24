"use server";

import { revalidatePath } from "next/cache";
import { escribir, requerirAdmin } from "@/lib/desafios/datos";
import { TEXTOS } from "@/lib/desafios/textos";
import { ok, type Resultado } from "@/lib/desafios/resultado";

/** La base vuelve a chequear que sea un administrador en cada función. */
async function hacer(fn: string, args: Record<string, unknown>): Promise<Resultado> {
  await requerirAdmin();
  const r = await escribir(fn, args);
  if (r) return r;
  revalidatePath("/admin/desafios");
  return ok(TEXTOS.desafios.admin.listo);
}

export async function resolver(id: string, _prev: Resultado, f: FormData): Promise<Resultado> {
  return hacer("admin_resolver_disputa", {
    p_id: id,
    // "x" nunca es válido: sin ganador elegido la base lo rechaza en vez de anular.
    p_ganador: String(f.get("ganador") || "x"),
    p_toques_retador: Number(f.get("toques_retador")),
    p_toques_desafiado: Number(f.get("toques_desafiado")),
    p_motivo: String(f.get("motivo") ?? ""),
  });
}

export async function anular(id: string): Promise<Resultado> {
  return hacer("admin_resolver_disputa", { p_id: id, p_ganador: null, p_toques_retador: null, p_toques_desafiado: null, p_motivo: null });
}

export async function suspender(id: string, si: boolean): Promise<Resultado> {
  return hacer("admin_suspender", { p_id: id, p_suspender: si });
}

export async function cerrarReporte(autor: string, sobre: string): Promise<Resultado> {
  return hacer("admin_cerrar_reporte", { p_autor: autor, p_sobre: sobre });
}
