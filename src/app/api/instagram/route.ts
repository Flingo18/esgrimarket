import { posteosPendientes } from "@/lib/instagram";
import { publicadas } from "@/lib/instagram-servidor";

export const dynamic = "force-dynamic";

/**
 * Los productos que faltan postear en Instagram. Lo consulta n8n, que es quien
 * tiene el permiso para publicar y marca cada producto al postearlo.
 *
 * No pide clave: devuelve lo mismo que ya se ve en la portada.
 */
export async function GET() {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL ?? "https://esgrimarket.com.ar";
  const posteos = posteosPendientes(await publicadas(), new Date());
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
