import type { Metadata } from "next";
import Link from "next/link";
import { Boton, estiloBoton, estiloFiltro, Selector, Tarjeta, Vacio } from "@/components/desafios/ui";
import { esUuid, leer, listaSalas, opcionesDeSala, usuarioActual } from "@/lib/desafios/datos";
import { ARMAS, esArma, type FilaRanking } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";

export const metadata: Metadata = {
  title: "Ranking y desafíos de esgrima",
  description: "El ranking de los asaltos entre esgrimistas de todas las salas. Registrate, desafiá a alguien de tu arma y sumá puntos.",
  alternates: { canonical: "/desafios/ranking" },
  openGraph: { url: "/desafios/ranking" },
};

/** Público: se ve sin cuenta. La base ya devuelve solo lo que se puede publicar. */
export default async function RankingPage({ searchParams }: { searchParams: Promise<{ arma?: string; sala?: string }> }) {
  const s = await searchParams;
  const arma = esArma(s.arma) ? s.arma : null;
  const t = TEXTOS;
  const sala = esUuid(s.sala) ? s.sala : "";
  const [filas, salas, user] = await Promise.all([
    leer<FilaRanking[]>("ranking_publico", { p_arma: arma, p_sala: sala || null }),
    listaSalas(),
    usuarioActual(),
  ]);
  const participa = user ? await leer<boolean>("es_competidor") : false;
  const td = t.desafios;
  const tr = td.ranking;
  const url = (a: string | null) => `/desafios/ranking?${new URLSearchParams({ ...(a && { arma: a }), ...(sala && { sala }) })}`;

  return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h1 className="text-2xl font-semibold tracking-tight">{tr.titulo}</h1>
            <p className="text-sm text-texto-suave">{tr.intro}</p>
          </div>
          {!participa && (
            <Link href={user ? "/desafios" : "/ingresar?next=/desafios"} className={estiloBoton()}>
              {tr.participar}
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[null, ...ARMAS].map((a) => (
              <Link key={a ?? "general"} href={url(a)} aria-current={a === arma ? "page" : undefined} className={estiloFiltro(a === arma)}>
                {a ? t.comun.armas[a] : tr.general}
              </Link>
            ))}
          </div>
          {salas.length > 0 && (
            <form className="flex items-end gap-2">
              {arma && <input type="hidden" name="arma" value={arma} />}
              <Selector
                key={sala}
                etiqueta={tr.sala}
                name="sala"
                defaultValue={sala}
                opciones={[{ valor: "", texto: tr.todas }, ...opcionesDeSala(salas)]}
              />
              <Boton variante="secundario">{tr.filtrar}</Boton>
            </form>
          )}
        </div>

        <Tarjeta>
          {filas.length === 0 ? (
            <Vacio>{tr.vacio}</Vacio>
          ) : (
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
                      <td className={`w-10 py-3 pr-3 pl-1 text-right ${f.posicion <= 3 ? "text-lg font-semibold" : "text-texto-suave"}`}>{f.posicion}</td>
                      <td className="py-3 pr-3">
                        <span className="font-medium">{f.nombre}</span>
                        {f.mio && ` (${tr.vos})`}
                        <span className="block text-texto-suave">
                          {[f.nivel ? `${td.nivel(f.nivel)}, ${td.rangos[f.nivel]}` : f.armas.map((a) => t.comun.armas[a]).join(", "), f.sala].filter(Boolean).join(" · ")}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right text-lg font-semibold">{f.puntos}</td>
                      <td className="py-3 pr-3 text-right">{f.ganados}</td>
                      <td className="hidden py-3 text-right sm:table-cell">{f.toques}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>

        <section className="flex max-w-prose flex-col gap-2 text-sm">
          <h2 className="text-base font-semibold">{tr.comoSePuntua}</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {tr.reglas.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>
  );
}
