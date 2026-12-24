import { Tarjeta } from "@/components/desafios/ui";
import type { FilaRanking } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";

/** Los puestos del ranking. Sin asaltos todavía, los tres del podio son huecos del álbum. */
export function TablaRanking({ filas }: { filas: FilaRanking[] }) {
  const t = TEXTOS;
  const td = t.desafios;
  const tr = td.ranking;

  if (filas.length === 0) {
    return (
      <div>
        <p className="text-xl font-extrabold leading-snug text-balance">{tr.vacio}</p>
        <ol className="mt-4 grid grid-cols-3 gap-3 sm:gap-5">
          {[1, 2, 3].map((n) => (
            <li
              key={n}
              className="grid aspect-square max-h-52 w-full place-content-center justify-items-center rounded-2xl border-[3px] border-dashed border-album-linea bg-album-hondo"
            >
              <span className="text-5xl sm:text-7xl font-black leading-none tracking-[-0.03em] tabular-nums">{n}º</span>
              <span className="mt-2 font-bold">{tr.libre}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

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
                <td className={`w-12 py-3 pr-3 pl-1 text-right ${f.posicion <= 3 ? "text-3xl font-black tracking-[-0.03em]" : "text-lg font-bold text-texto-suave"}`}>{f.posicion}</td>
                <td className="py-3 pr-3 normal-nums">
                  <span className="text-lg font-extrabold leading-tight">{f.nombre}</span>
                  {f.mio && ` (${tr.vos})`}
                  <span className="block text-texto-suave">
                    {[f.nivel ? `${td.nivel(f.nivel)}, ${td.rangos[f.nivel]}` : f.armas.map((a) => t.comun.armas[a]).join(", "), f.sala].filter(Boolean).join(" · ")}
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
