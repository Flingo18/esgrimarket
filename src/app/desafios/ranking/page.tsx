import type { Metadata } from "next";
import Link from "next/link";
import { Boton, estiloBoton, estiloFiltro, Selector } from "@/components/desafios/ui";
import { esUuid, leer, listaSalas, opcionesDeSala, usuarioActual } from "@/lib/desafios/datos";
import { ARMAS, esArma, type FilaRanking } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";
import { TablaRanking } from "./tabla";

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
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{tr.titulo}</h1>
            <p className="mt-2 text-lg leading-snug">{tr.intro}</p>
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

        <TablaRanking filas={filas} />

        <section className="flex max-w-prose flex-col gap-2">
          <h2 className="text-2xl font-black tracking-[-0.02em]">{tr.comoSePuntua}</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {tr.reglas.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>
  );
}
