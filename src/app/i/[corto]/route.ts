import { redirect } from "next/navigation";

import { publicadas } from "@/lib/instagram-servidor";

/**
 * El link corto de los posteos: `/i/81588534` lleva a la publicación.
 *
 * En Instagram el link del texto no se toca, se copia o se tipea, y el id
 * entero son 36 letras. Si ya no está publicada, va a la portada.
 */
export async function GET(_: Request, { params }: { params: Promise<{ corto: string }> }) {
  const { corto } = await params;
  const id = /^[0-9a-f]{8}$/i.test(corto)
    ? (await publicadas()).find((p) => p.id.startsWith(corto.toLowerCase()))?.id
    : undefined;
  redirect(id ? `/p/${id}` : "/");
}
