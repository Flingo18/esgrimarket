import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Chapa, Selector, Tarjeta, Vacio } from "@/components/desafios/ui";
import { esUuid, leer, requerirCompetidor } from "@/lib/desafios/datos";
import { elegir, MOTIVOS_REPORTE, type PerfilRival } from "@/lib/desafios/tipos";
import { textosActuales, traductor } from "@/lib/idioma/servidor";
import { desafiar, reportar } from "../../acciones";
import { ANCHO, TablaArmas } from "../../partes";

/** Perfil de un rival. La base decide si esta persona lo puede ver. */
export default async function FichaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ como?: string }> }) {
  const [{ id }, { como }] = await Promise.all([params, searchParams]);
  const [t, tx] = await Promise.all([textosActuales(), traductor()]);
  const [{ competidores }] = await Promise.all([requerirCompetidor()]);
  const td = t.desafios;
  const yo = elegir(competidores, como);
  const p = yo && esUuid(id) ? await leer<PerfilRival | null>("perfil_competidor", { p_yo: yo.id, p_id: id }) : null;
  if (!yo || !p) {
    return (
      <div className={ANCHO}>
        <Vacio>{td.perfilRival.noDisponible}</Vacio>
      </div>
    );
  }
  return (
    <div className={ANCHO}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em]">{p.nombre}</h1>
        <Chapa tono="azul">{td.categorias[p.categoria]}</Chapa>
        <p className="w-full text-sm text-texto-suave">{p.sala ?? td.sinSala}</p>
      </div>
      {p.puedo_desafiar && p.armas_en_comun.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {p.armas_en_comun.map((a) => (
            <FormAccion key={a} accion={desafiar.bind(null, yo.id, p.id, a)} className="flex flex-col gap-1">
              <Boton>{td.perfilRival.desafiarEn(t.comun.armas[a])}</Boton>
            </FormAccion>
          ))}
        </div>
      )}
      {!p.puedo_desafiar && !p.propio && !p.bloqueado && <p className="text-sm">{td.rivales.soloEl}</p>}
      <Tarjeta>
        <TablaArmas armas={p.armas} t={t} />
      </Tarjeta>
      <Tarjeta titulo={td.perfilRival.resenas(p.resenas)}>
        {p.estrellas === null ? (
          <p className="text-sm text-texto-suave">{td.perfilRival.sinResenas}</p>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-xl font-semibold tabular-nums">{td.perfilRival.estrellas(Number(p.estrellas).toLocaleString(tx.region))}</p>
            {Object.keys(p.etiquetas).length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {Object.entries(p.etiquetas).map(([e, n]) => (
                  <li key={e}>
                    <Chapa>
                      {td.detalle.etiquetas[e] ?? e} ({n})
                    </Chapa>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Tarjeta>
      {!p.propio && !p.bloqueado && (
        <details className="text-sm">
          <summary className="cursor-pointer text-texto-suave">{td.perfilRival.reportar}</summary>
          <FormAccion accion={reportar.bind(null, yo.id, p.id)} confirmar={td.perfilRival.confirmarReporte} className="mt-3 flex max-w-sm flex-col gap-3">
            <p>{td.perfilRival.reportarAyuda}</p>
            <Selector etiqueta={td.perfilRival.motivo} name="motivo" opciones={MOTIVOS_REPORTE.map((m) => ({ valor: m, texto: td.perfilRival.motivos[m] }))} />
            <Boton variante="peligro" className="self-start">
              {td.perfilRival.reportar}
            </Boton>
          </FormAccion>
        </details>
      )}
    </div>
  );
}
