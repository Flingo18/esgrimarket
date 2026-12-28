import { placa } from "@/lib/instagram-placa";

/** La imagen de la historia, vertical. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return placa((await params).id, "historia");
}
