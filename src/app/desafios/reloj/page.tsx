import { textosActuales } from "@/lib/idioma/servidor";
import { Reloj } from "./reloj";

/** El reloj suelto: el mismo del desafío, sin guardar nada. */
export default async function RelojPage() {
  const t = (await textosActuales()).desafios.reloj;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-4">
      <h1 className="sr-only">{t.titulo}</h1>
      <p className="text-sm text-texto-suave">{t.libre}</p>
      <div className="papel rounded-2xl p-3 sm:p-4">
        <Reloj desafioId={null} nombres={[t.izquierda, t.derecha]} />
      </div>
    </div>
  );
}
