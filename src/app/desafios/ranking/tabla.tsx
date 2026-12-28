import { Tarjeta } from "@/components/desafios/ui";
import type { FilaRanking, FilaRankingGrupos, FilaRankingSalas } from "@/lib/desafios/tipos";
import { textosActuales, traductor } from "@/lib/idioma/servidor";

/** Sin asaltos todavía, los tres del podio son huecos del álbum. */
async function PodioVacio({ texto }: { texto: string }) {
  const [t, tx] = await Promise.all([textosActuales(), traductor()]);
  return (
    <div>
      <p className="text-xl font-extrabold leading-snug text-balance">{texto}</p>
      <ol className="mt-4 grid grid-cols-3 gap-3 sm:gap-5">
        {[1, 2, 3].map((n) => (
          <li
            key={n}
            className="grid aspect-square max-h-52 w-full place-content-center justify-items-center rounded-2xl border-[3px] border-dashed border-album-linea bg-album-hondo"
          >
            <span className="text-5xl sm:text-7xl font-black leading-none tracking-[-0.03em] tabular-nums">{tx("{0}º", n)}</span>
            <span className="mt-2 font-bold">{t.desafios.ranking.libre}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const estiloPuesto = (posicion: number) =>
  `w-12 py-3 pr-3 pl-1 text-right ${posicion <= 3 ? "text-3xl font-black tracking-[-0.03em]" : "text-lg font-bold text-texto-suave"}`;

/** Los puestos del ranking de esgrimistas. */
export async function TablaRanking({ filas }: { filas: FilaRanking[] }) {
  const t = await textosActuales();
  const td = t.desafios;
  const tr = td.ranking;

  if (filas.length === 0) return <PodioVacio texto={tr.vacio} />;

  return (
    <Tarjeta>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="text-left text-texto-suave">
            <tr>
              <th className="py-2 pr-3 font-medium">
                <span className="sr-only">{tr.puesto}</span>
              </th>
              <th className="py-2 pr-3 font-medium">{tr.esgrimista}</th>
              <th className="py-2 pr-3 text-right font-medium">{tr.puntos}</th>
              <th className="py-2 pr-3 text-right font-medium">{tr.ganados}</th>
              <th className="hidden py-2 text-right font-medium sm:table-cell">{tr.toques}</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id} className={`border-t border-borde ${f.mio ? "bg-acento-suave" : ""}`}>
                <td className={estiloPuesto(f.posicion)}>{f.posicion}</td>
                <td className="py-3 pr-3 normal-nums">
                  <span className="text-lg font-extrabold leading-tight">{f.nombre}</span>
                  {f.mio && ` (${tr.vos})`}
                  <span className="block text-texto-suave">
                    {[f.nivel ? td.nivel(f.nivel) : f.armas.map((a) => t.comun.armas[a]).join(", "), f.sala].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td className="py-3 pr-3 text-right text-2xl font-extrabold">{f.puntos}</td>
                <td className="py-3 pr-3 text-right">{f.ganados}</td>
                <td className="hidden py-3 text-right sm:table-cell">{f.toques}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  );
}

/** Los puestos del ranking de salas. */
export async function TablaSalas({ filas }: { filas: FilaRankingSalas[] }) {
  const tr = (await textosActuales()).desafios.ranking;

  if (filas.length === 0) return <PodioVacio texto={tr.salas.vacio} />;

  return (
    <Tarjeta>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-texto-suave">
          <tr>
            <th className="py-2 pr-3 font-medium">
              <span className="sr-only">{tr.puesto}</span>
            </th>
            <th className="py-2 pr-3 font-medium">{tr.sala}</th>
            <th className="py-2 pr-3 text-right font-medium">{tr.puntos}</th>
            <th className="py-2 text-right font-medium">{tr.ganados}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id} className={`border-t border-borde ${f.mia ? "bg-acento-suave" : ""}`}>
              <td className={estiloPuesto(f.posicion)}>{f.posicion}</td>
              <td className="py-3 pr-3 normal-nums">
                <span className="text-lg font-extrabold leading-tight [overflow-wrap:anywhere]">{f.nombre}</span>
                {f.mia && ` (${tr.salas.tuya})`}
                <span className="block text-texto-suave">
                  {tr.salas.esgrimistas(f.esgrimistas)} · {tr.salas.asaltos(f.asaltos)}
                </span>
              </td>
              <td className="py-3 pr-3 text-right text-2xl font-extrabold">{f.puntos}</td>
              <td className="py-3 pr-1 text-right">{f.ganados}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Tarjeta>
  );
}

/** Los puestos de países o de federaciones. */
export async function TablaGrupos({
  filas,
  nombre,
  columna,
  propia,
  vacio,
}: {
  filas: FilaRankingGrupos[];
  nombre: (id: string) => string;
  columna: string;
  propia: string;
  vacio: string;
}) {
  const tr = (await textosActuales()).desafios.ranking;

  if (filas.length === 0) return <PodioVacio texto={vacio} />;

  return (
    <Tarjeta>
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-texto-suave">
          <tr>
            <th className="py-2 pr-3 font-medium">
              <span className="sr-only">{tr.puesto}</span>
            </th>
            <th className="py-2 pr-3 font-medium">{columna}</th>
            <th className="py-2 pr-3 text-right font-medium">{tr.puntos}</th>
            <th className="hidden py-2 text-right font-medium min-[360px]:table-cell">{tr.ganados}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id} className={`border-t border-borde ${f.mia ? "bg-acento-suave" : ""}`}>
              <td className={estiloPuesto(f.posicion)}>{f.posicion}</td>
              <td className="py-3 pr-3 normal-nums">
                <span className="text-lg font-extrabold leading-tight">{nombre(f.id)}</span>
                {f.mia && ` (${propia})`}
                <span className="block text-texto-suave">{tr.grupos.salas(f.salas)}</span>
              </td>
              <td className="py-3 pr-3 text-right text-2xl font-extrabold">{f.puntos}</td>
              <td className="hidden py-3 pr-1 text-right min-[360px]:table-cell">{f.ganados}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Tarjeta>
  );
}
