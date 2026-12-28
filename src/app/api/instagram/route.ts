import { posteosPendientes } from "@/lib/instagram";
import { esPaisEntrega } from "@/lib/geo";
import { publicadas } from "@/lib/instagram-servidor";

export const dynamic = "force-dynamic";

/**
 * Los productos que faltan postear en Instagram. Lo consulta n8n, que es quien
 * tiene el permiso para publicar y marca cada producto al postearlo.
 *
 * `?pais=CL` trae los de Chile; sin nada, los de Argentina. Van separados para
 * que lo de un país no pueda salir en la cuenta de otro.
 *
 * No pide clave: devuelve lo mismo que ya se ve en la portada.
 */
export async function GET(pedido: Request) {
  const pais = new URL(pedido.url).searchParams.get("pais") ?? "AR";
  if (!esPaisEntrega(pais)) return Response.json({ error: "No hay cuenta para ese país." }, { status: 400 });
  const sitio = process.env.NEXT_PUBLIC_SITE_URL ?? "https://esgrimarket.com.ar";
  const posteos = posteosPendientes(await publicadas(), new Date(), pais);
  return Response.json(
    {
      posteos: posteos.map((p) => ({
        ...p,
        imagen: `${sitio}/p/${p.id}/instagram.jpg`,
        historia: `${sitio}/p/${p.id}/historia.jpg`,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
