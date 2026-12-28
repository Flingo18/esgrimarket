import { createClient } from "@supabase/supabase-js";

import type { ParaPostear } from "./instagram";
import type { Database } from "./supabase/database.types";

type Fila = ParaPostear & { fotos: { path: string; orden: number }[] };

/**
 * Lo que está publicado ahora, como lo ve cualquiera.
 *
 * Con la clave anónima y sin cookies: así un admin logueado no hace que se
 * cuele en Instagram algo que el público no ve.
 */
export async function publicadas(): Promise<Fila[]> {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await supabase
    .from("publicaciones")
    .select(
      "id, autor_id, titulo, categoria, tipo, armas_compatibles, es_electrica, empunadura, talle, " +
        "nivel_proteccion, mano, marca, estado, moneda_base, monto, zonas, creado_en, instagram_en, en_instagram, " +
        "instagram_post_id, instagram_historia_id, " +
        "fotos!inner(path, orden)",
    )
    .eq("situacion", "activa")
    .gt("vence_en", new Date().toISOString())
    .order("creado_en", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Fila[];
}
