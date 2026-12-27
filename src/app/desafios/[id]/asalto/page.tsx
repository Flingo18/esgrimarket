import Link from "next/link";
import { redirect } from "next/navigation";
import { estiloBoton } from "@/components/desafios/ui";
import { esUuid, misDesafios, rpc } from "@/lib/desafios/datos";
import type { DesafioCompleto } from "@/lib/desafios/tipos";
import { textosActuales } from "@/lib/idioma/servidor";
import { Reloj } from "../../reloj/reloj";

export default async function AsaltoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await misDesafios();
  if (!esUuid(id)) redirect("/desafios");
  const { data } = await rpc("ver_desafio", { p_id: id });
  const d = data as DesafioCompleto | null;
  if (d?.estado !== "aceptado") redirect(`/desafios/${id}`);
  const t = await textosActuales();
  const rival = d.rival ?? t.desafios.baja;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-4">
      <h1 className="sr-only">{t.desafios.detalle.asalto}</h1>
      <Link href={`/desafios/${id}`} className={`${estiloBoton("link")} self-start`}>
        {t.desafios.reloj.volver}
      </Link>
      <div className="papel rounded-2xl p-3 sm:p-4">
        <Reloj desafioId={id} nombres={d.lado === "retador" ? [d.yo, rival] : [rival, d.yo]} />
      </div>
    </div>
  );
}
