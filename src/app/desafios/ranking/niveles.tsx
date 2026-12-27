import { fechaCorta, Tarjeta } from "@/components/desafios/ui";
import { textosActuales } from "@/lib/idioma/servidor";
import { conSigno, INICIO_SEMANAL, UMBRALES } from "@/lib/desafios/tipos";

/** Los 100 niveles, cuánto vale cada asalto y la pérdida por semana sin tirar. */
export async function Niveles() {
  const td = (await textosActuales()).desafios;
  const tn = td.ranking.niveles;
  const parrafos = (ps: string[]) => ps.map((p) => <p key={p}>{p}</p>);

  return (
    <section id="niveles" className="flex scroll-mt-32 flex-col gap-6">
      <div className="flex max-w-prose flex-col gap-2">
        <h2 className="text-2xl font-black tracking-[-0.02em]">{tn.titulo}</h2>
        {parrafos(tn.intro)}
      </div>

      <Tarjeta>
        <ol className="columns-2 gap-x-6 sm:columns-4">
          {UMBRALES.map((puntos, i) => (
            <li key={puntos} className="flex break-inside-avoid items-baseline justify-between gap-2 border-b border-borde py-1.5 tabular-nums">
              <span className="text-lg font-black">{i + 1}</span>
              <span className="shrink-0 text-sm text-texto-suave">{tn.desde(puntos)}</span>
            </li>
          ))}
        </ol>
      </Tarjeta>

      <div className="flex max-w-prose flex-col gap-2">
        <h3 className="text-xl font-extrabold">{tn.semanaTitulo}</h3>
        {parrafos(tn.semana(fechaCorta(INICIO_SEMANAL)))}
      </div>

      <Tarjeta titulo={tn.valeTitulo}>
        <p className="text-texto-suave">{tn.valeIntro}</p>
        <table className="w-full tabular-nums">
          <thead className="text-left text-sm text-texto-suave">
            <tr>
              <th className="py-2 pr-3 font-medium">{tn.rival}</th>
              <th className="py-2 pr-3 text-right font-medium">{tn.ganas}</th>
              <th className="py-2 text-right font-medium">{tn.perdes}</th>
            </tr>
          </thead>
          <tbody>
            {tn.filas.map(([rival, gana, pierde]) => (
              <tr key={rival} className="border-t border-borde">
                <th scope="row" className="py-2 pr-3 text-left font-bold">{rival}</th>
                <td className="py-2 pr-3 text-right font-extrabold">{conSigno(gana)}</td>
                <td className="py-2 text-right">{conSigno(pierde)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tarjeta>
    </section>
  );
}
