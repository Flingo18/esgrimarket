import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import Link from "next/link";
import { Boton, estiloBoton, estiloFiltro, Selector } from "@/components/desafios/ui";
import { esUuid, leer, listaSalas, opcionesDeSala, usuarioActual } from "@/lib/desafios/datos";
import { ARMAS, esArma, type FilaRanking, type FilaRankingGrupos, type FilaRankingSalas } from "@/lib/desafios/tipos";
import { textosActuales } from "@/lib/idioma/servidor";
import { nombrePais } from "@/lib/paises";
import { FEDERACIONES, nombreNacional, type FederacionId } from "@/lib/torneos";
import { Niveles } from "./niveles";
import { TablaGrupos, TablaRanking, TablaSalas } from "./tabla";

const VISTAS = ["esgrimistas", "salas", "federaciones", "paises"] as const;
type Vista = (typeof VISTAS)[number];

const grupos = (por: "pais" | "federacion", arma: string | null) =>
  leer<FilaRankingGrupos[]>("ranking_grupos", { p_por: por, p_arma: arma });

/** Las regionales y las nacionales van aparte: juntas, la nacional siempre ganaría. */
async function Federaciones({ arma }: { arma: string | null }) {
  const [t, tx, regionales, nacionales] = await Promise.all([
    textosActuales(), traductor(), grupos("federacion", arma), grupos("pais", arma),
  ]);
  const tg = t.desafios.ranking.grupos;
  const comun = { columna: tg.federacion, propia: tg.tuya, vacio: tg.vacioFederaciones };
  const bloques = [
    { titulo: tg.regionales, filas: regionales, nombre: (id: string) => FEDERACIONES[id as FederacionId] ?? id },
    { titulo: tg.nacionales, filas: nacionales, nombre: (id: string) => nombreNacional(id, tx) },
  ];
  return bloques.map(({ titulo, ...b }) => (
    <section key={titulo} className="flex flex-col gap-3">
      <h2 className="text-2xl font-black tracking-[-0.02em]">{titulo}</h2>
      <TablaGrupos {...comun} {...b} />
    </section>
  ));
}

async function Paises({ arma }: { arma: string | null }) {
  const [t, tx, filas] = await Promise.all([textosActuales(), traductor(), grupos("pais", arma)]);
  const tg = t.desafios.ranking.grupos;
  return <TablaGrupos filas={filas} nombre={(id) => tx(nombrePais(id))} columna={tg.pais} propia={tg.tuyo} vacio={tg.vacioPaises} />;
}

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
  const vista = VISTAS.find((v) => v === s.ver) ?? "esgrimistas";
  const porEsgrimistas = vista === "esgrimistas";
  const sala = porEsgrimistas && esUuid(s.sala) ? s.sala : "";
  const [tabla, salas, user] = await Promise.all([
    vista === "federaciones" ? <Federaciones arma={arma} />
      : vista === "paises" ? <Paises arma={arma} />
      : vista === "salas"
      ? leer<FilaRankingSalas[]>("ranking_salas", { p_arma: arma }).then((filas) => <TablaSalas filas={filas} />)
      : leer<FilaRanking[]>("ranking_publico", { p_arma: arma, p_sala: sala || null }).then((filas) => <TablaRanking filas={filas} />),
    porEsgrimistas ? listaSalas() : [],
    usuarioActual(),
  ]);
  const participa = user ? await leer<boolean>("es_competidor") : false;
  const td = t.desafios;
  const tr = td.ranking;
  const tg = tr.grupos;
  const pestaña: Record<Vista, { titulo: string; intro: string; reglas: string[] }> = {
    esgrimistas: { titulo: tr.verEsgrimistas, intro: tr.intro, reglas: [] },
    salas: { titulo: tr.verSalas, intro: tr.salas.intro, reglas: tr.salas.reglas },
    federaciones: { titulo: tr.verFederaciones, intro: tg.introFederaciones, reglas: [...tg.reglasFederaciones, ...tr.salas.reglas] },
    paises: { titulo: tr.verPaises, intro: tg.introPaises, reglas: [...tg.reglasPaises, ...tr.salas.reglas] },
  };
  const url = (a: string | null, v: Vista = vista) => {
    const q = new URLSearchParams({ ...(v !== "esgrimistas" && { ver: v }), ...(a && { arma: a }), ...(v === "esgrimistas" && sala && { sala }) });
    return `/desafios/ranking${q.size ? `?${q}` : ""}`;
  };

  return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-md">
            <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{tr.titulo}</h1>
            <p className="mt-2 text-lg leading-snug">{pestaña[vista].intro}</p>
          </div>
          {!participa && (
            <Link href={user ? "/desafios" : "/ingresar?next=/desafios"} className={estiloBoton()}>
              {tr.participar}
            </Link>
          )}
        </div>

        <nav aria-label={tr.titulo} className="flex flex-wrap gap-x-4 border-b-2 sm:gap-x-6 border-album-linea">
          {VISTAS.map((v) => (
            <Link
              key={v}
              href={url(arma, v)}
              aria-current={v === vista ? "page" : undefined}
              className={`-mb-0.5 inline-flex min-h-11 items-center border-b-4 text-base sm:text-xl font-extrabold ${
                v === vista ? "border-coral" : "border-transparent hover:border-album-linea"
              }`}
            >
              {pestaña[v].titulo}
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
            {[...pestaña[vista].reglas, ...tr.reglas].map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>

        {porEsgrimistas && <Niveles />}
      </div>
  );
}
