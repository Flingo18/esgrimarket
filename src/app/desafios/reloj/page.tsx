import { TEXTOS } from "@/lib/desafios/textos";
import { Reloj } from "./reloj";

/** El reloj suelto: el mismo del desafío, sin guardar nada. */
export default async function RelojPage() {
  const t = TEXTOS.desafios.reloj;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 py-4">
      <h1 className="sr-only">{t.titulo}</h1>
      <p className="text-sm text-texto-suave">{t.libre}</p>
      <Reloj desafioId={null} nombres={[t.izquierda, t.derecha]} />
    </div>
  );
}
