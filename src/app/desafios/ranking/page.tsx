import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Link from "next/link";
import { Boton, estiloBoton, estiloFiltro, Selector } from "@/components/desafios/ui";
import { esUuid, leer, listaSalas, opcionesDeSala, usuarioActual } from "@/lib/desafios/datos";
import { ARMAS, esArma, type FilaRanking, type FilaRankingSalas } from "@/lib/desafios/tipos";
import { textosActuales } from "@/lib/idioma/servidor";
import { Niveles } from "./niveles";
import { TablaRanking, TablaSalas } from "./tabla";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return {
  title: tx("Ranking y desafíos de esgrima"),
  description: tx("El ranking de los asaltos entre esgrimistas de todas las salas. Registrate, desafiá a alguien de tu arma y sumá puntos."),
  alternates: { canonical: "/desafios/ranking" },
  openGraph: { url: "/desafios/ranking" },
};
}

/** Público: se ve sin cuenta. La base ya devuelve solo lo que se puede publicar. */
export default async function RankingPage({ searchParams }: { searchParams: Promise<{ arma?: string; sala?: string; ver?: string }> }) {
  const s = await searchParams;
  const arma = esArma(s.arma) ? s.arma : null;
  const t = await textosActuales();
  const porSalas = s.ver === "salas";
  const sala = !porSalas && esUuid(s.sala) ? s.sala : "";
  const [tabla, salas, user] = await Promise.all([
    porSalas
      ? leer<FilaRankingSalas[]>("ranking_salas", { p_arma: arma }).then((filas) => <TablaSalas filas={filas} />)
      : leer<FilaRanking[]>("ranking_publico", { p_arma: arma, p_sala: sala || null }).then((filas) => <TablaRanking filas={filas} />),
    porSalas ? [] : listaSalas(),
    usuarioActual(),
  ]);
  const participa = user ? await leer<boolean>("es_competidor") : false;
  const td = t.desafios;
  const tr = td.ranking;
  const url = (a: string | null, salas = porSalas) => {
    const q = new URLSearchParams({ ...(salas && { ver: "salas" }), ...(a && { arma: a }), ...(!salas && sala && { sala }) });
    return `/desafios/ranking${q.size ? `?${q}` : ""}`;
  };

  return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{tr.titulo}</h1>
            <p className="mt-2 text-lg leading-snug">{porSalas ? tr.salas.intro : tr.intro}</p>
          </div>
          {!participa && (
            <Link href={user ? "/desafios" : "/ingresar?next=/desafios"} className={estiloBoton()}>
              {tr.participar}
            </Link>
          )}
        </div>

        <nav aria-label={tr.titulo} className="flex gap-6 border-b-2 border-album-linea">
          {[false, true].map((v) => (
            <Link
              key={String(v)}
              href={url(arma, v)}
              aria-current={v === porSalas ? "page" : undefined}
              className={`-mb-0.5 inline-flex min-h-11 items-center border-b-4 text-xl font-extrabold ${
                v === porSalas ? "border-amarillo" : "border-transparent hover:border-album-linea"
              }`}
            >
              {v ? tr.verSalas : tr.verEsgrimistas}
            </Link>
          ))}
        </nav>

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

        {tabla}

        <section className="flex max-w-prose flex-col gap-2">
          <h2 className="text-2xl font-black tracking-[-0.02em]">{tr.comoSePuntua}</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {(porSalas ? [...tr.salas.reglas, ...tr.reglas] : tr.reglas).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>

        {!porSalas && <Niveles />}
      </div>
  );
}
