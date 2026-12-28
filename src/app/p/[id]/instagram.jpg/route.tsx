import { placa } from "@/lib/instagram-placa";

/** La imagen del posteo. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return placa((await params).id, "posteo");
}
