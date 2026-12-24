import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";

import { avisarDesafio } from "@/lib/avisos";
import { crearClienteAdmin } from "@/lib/supabase/admin";

import { TEXTOS } from "./textos";
import type { Arma, Lado } from "./tipos";

type Parte = { nombre: string | null; email: string | null; user_id: string | null };
export type TipoAviso = "nuevo" | "aceptado" | "rechazado" | "cancelado" | "informado" | "confirmado" | "disputa";

/**
 * Le avisa por mail al otro lado del desafío, después de responder la página.
 * Si el mail falla no se deshace nada: el desafío igual figura al entrar.
 * Quien llama ya hizo la acción con su sesión (la base validó el permiso).
 */
export function avisarAlRival(desafioId: string, quienActuo: string, tipo: TipoAviso): void {
  after(async () => {
    try {
      const admin = crearClienteAdmin() as unknown as SupabaseClient;
      const { data } = await admin.rpc("desafio_para_avisar", { p_id: desafioId });
      if (!data) return;
      const d = data as { arma: Arma } & Record<Lado, Parte>;
      const [actuo, destino] = d.retador.user_id === quienActuo ? [d.retador, d.desafiado] : [d.desafiado, d.retador];
      if (!destino.email) return;
      const t = TEXTOS.desafios;
      const texto = t.mail[tipo](destino.nombre ?? t.baja, actuo.nombre ?? t.baja, TEXTOS.comun.armas[d.arma]);
      await avisarDesafio({ para: destino.email, texto, url: `${process.env.NEXT_PUBLIC_SITE_URL}/desafios/${desafioId}` });
    } catch (e) {
      console.error("No se pudo avisar el desafío:", tipo, e instanceof Error ? e.message : e);
    }
  });
}
