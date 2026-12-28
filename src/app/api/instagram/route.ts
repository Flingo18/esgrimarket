import type { NextRequest } from "next/server";

import { posteosNuevos } from "@/lib/instagram";
import { publicadas } from "@/lib/instagram-servidor";

/**
 * Los productos nuevos listos para postear en Instagram. Lo consulta n8n, que
 * es quien lleva la cuenta de lo ya posteado y tiene el permiso para publicar.
 *
 * No pide clave: devuelve lo mismo que ya se ve en la portada.
 */
export async function GET(request: NextRequest) {
  const desde = new Date(request.nextUrl.searchParams.get("desde") ?? "");
  if (Number.isNaN(desde.getTime())) {
    return Response.json({ error: "Falta `desde`, una fecha ISO." }, { status: 400 });
  }
  const sitio = process.env.NEXT_PUBLIC_SITE_URL ?? "https://esgrimarket.com.ar";
  const posteos = posteosNuevos(await publicadas(), desde, new Date());
  return Response.json(
    { posteos: posteos.map((p) => ({ ...p, imagen: `${sitio}/p/${p.id}/instagram.jpg`, historia: `${sitio}/p/${p.id}/historia.jpg` })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
