import Link from "next/link";
import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Campo, Chapa, estiloFiltro, Selector, Tarjeta, Vacio } from "@/components/desafios/ui";
import { esUuid, leer, listaSalas, opcionesDeSala, requerirCompetidor } from "@/lib/desafios/datos";
import { conSigno, elegir, esArma, type Rival } from "@/lib/desafios/tipos";
import { textosActuales } from "@/lib/idioma/servidor";
import { desafiar } from "../acciones";
import { ANCHO } from "../partes";

type Busqueda = { como?: string; arma?: string; q?: string; sala?: string };

export default async function RivalesPage({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const s = await searchParams;
  const t = await textosActuales();
  const [{ competidores }, salas] = await Promise.all([requerirCompetidor(), listaSalas()]);
  const td = t.desafios;
  const yo = elegir(competidores, s.como);
  if (!yo) {
    return (
      <div className={ANCHO}>
        <Vacio>{td.inicio.suspendido}</Vacio>
      </div>
    );
  }
  const armas = yo.armas.map((a) => a.arma);
  const arma = esArma(s.arma) && armas.includes(s.arma) ? s.arma : armas[0];
  const sala = esUuid(s.sala) ? s.sala : "";
  const q = (s.q ?? "").slice(0, 60);
  const rivales = await leer<Rival[]>("buscar_rivales", { p_yo: yo.id, p_arma: arma, p_texto: q || null, p_sala: sala || null });
  const url = (cambio: Busqueda) => `/desafios/rivales?${new URLSearchParams({ como: yo.id, arma, ...(sala && { sala }), ...cambio })}`;
  const activos = competidores.filter((c) => !c.suspendido);

  return (
    <div className={ANCHO}>
      <div>
        <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{td.rivales.titulo}</h1>
        <p className="mt-2 text-lg leading-snug">{td.rivales.intro}</p>
      </div>

      <div className="flex flex-col gap-3">
        {activos.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-texto-suave">{td.rivales.como}</span>
            {activos.map((c) => (
              <Link key={c.id} href={`/desafios/rivales?como=${c.id}`} aria-current={c.id === yo.id ? "true" : undefined} className={estiloFiltro(c.id === yo.id)}>
                {c.nombre}
              </Link>
            ))}
          </div>
        )}
        {armas.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {armas.map((a) => (
              <Link key={a} href={url({ arma: a })} aria-current={a === arma ? "true" : undefined} className={estiloFiltro(a === arma)}>
                {t.comun.armas[a]}
              </Link>
            ))}
          </div>
        )}
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input type="hidden" name="como" value={yo.id} />
          <input type="hidden" name="arma" value={arma} />
          <Campo etiqueta={td.rivales.buscar} name="q" type="search" defaultValue={q} maxLength={60} />
          <Selector
            etiqueta={td.rivales.sala}
            name="sala"
            defaultValue={sala}
            opciones={[{ valor: "", texto: td.rivales.todasLasSalas }, ...opcionesDeSala(salas)]}
          />
          <Boton variante="secundario">{t.comun.acciones.buscar}</Boton>
        </form>
      </div>

      <Tarjeta>
        {rivales.length === 0 ? (
          <Vacio>{td.rivales.vacio}</Vacio>
        ) : (
          <ul className="divide-y divide-borde">
            {rivales.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <Link href={`/desafios/f/${r.id}?como=${yo.id}`} className="font-medium text-enlace underline">
                    {r.nombre}
                  </Link>
                  <p>
                    {td.nivel(r.nivel)} · {td.categorias[r.categoria]}
                    {r.sala && ` · ${r.sala}`}
                  </p>
                  <p className="text-texto-suave">
                    {r.puede === false ? td.rivales.soloEl : td.rivales.siGanas(conSigno(r.si_gano), conSigno(r.si_pierdo))}
                  </p>
                </div>
                {r.abierto ? (
                  <Chapa tono="azul">{td.rivales.abierto}</Chapa>
                ) : r.puede === false ? (
                  <Chapa>{td.rivales.noSePuede}</Chapa>
                ) : (
                  <FormAccion accion={desafiar.bind(null, yo.id, r.id, arma)} className="flex max-w-40 shrink-0 flex-col items-end gap-1">
                    <Boton>{td.rivales.desafiar}</Boton>
                  </FormAccion>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
