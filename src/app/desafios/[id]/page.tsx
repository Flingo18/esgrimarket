import Link from "next/link";
import { FormAccion } from "@/components/desafios/form-accion";
import { Aviso, Boton, Chapa, estiloBoton, fechaCorta, Tarjeta, Vacio } from "@/components/desafios/ui";
import { esUuid, misDesafios, rpc } from "@/lib/desafios/datos";
import { conSigno, type DesafioCompleto } from "@/lib/desafios/tipos";
import { textosActuales, traductor } from "@/lib/idioma/servidor";
import { cancelar, confirmarResultado, responder } from "../acciones";
import { ANCHO, ChapaEstado, fechaLarga } from "../partes";
import { FormResena, FormResultado } from "./formularios";

/** Un desafío: qué falta y quién lo tiene que hacer. */
export default async function DesafioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await misDesafios();
  const [t, tx] = await Promise.all([textosActuales(), traductor()]);
  const td = t.desafios;
  const { data } = esUuid(id) ? await rpc("ver_desafio", { p_id: id }) : { data: null };
  const volver = (
    <Link href="/desafios" className={`${estiloBoton("link")} self-start`}>
      {td.detalle.volver}
    </Link>
  );
  if (!data) {
    return (
      <div className={ANCHO}>
        <Vacio>{td.detalle.noEncontrado}</Vacio>
        {volver}
      </div>
    );
  }
  const d = data as DesafioCompleto;
  const rival = d.rival ?? td.baja;
  const retador = d.lado === "retador" ? d.yo : rival;
  const desafiado = d.lado === "retador" ? rival : d.yo;
  const arma = t.comun.armas[d.arma];
  const vence = fechaLarga(d.vence_en, tx.region);
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });
  const lados = [
    { lado: "retador", nombre: retador, toques: d.toques_retador },
    { lado: "desafiado", nombre: desafiado, toques: d.toques_desafiado },
  ] as const;

  return (
    <div className={ANCHO}>
      {volver}
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.02em] text-balance">
          {d.yo} {td.inicio.contra("")}
          {d.rival ? (
            <Link href={`/desafios/f/${d.rival_id}?como=${d.yo_id}`} className="text-enlace underline">
              {rival}
            </Link>
          ) : (
            rival
          )}
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <ChapaEstado estado={d.estado} t={t} />
          {arma}
          {d.rival_sala && <span className="text-texto-suave">{d.rival_sala}</span>}
        </p>
      </div>

      {d.estado === "pendiente" && (
        <Tarjeta>
          <p className="text-sm">{td.detalle.enJuego(conSigno(d.si_gano), conSigno(d.si_pierdo))}</p>
          {d.lado === "desafiado" ? (
            <>
              <p className="text-sm text-texto-suave">{td.detalle.contestarAntes(vence)}</p>
              <div className="flex flex-wrap gap-3">
                <FormAccion accion={responder.bind(null, d.id, true)}>
                  <Boton>{td.detalle.aceptar}</Boton>
                </FormAccion>
                <FormAccion accion={responder.bind(null, d.id, false)}>
                  <Boton variante="secundario">{td.detalle.rechazar}</Boton>
                </FormAccion>
              </div>
            </>
          ) : (
            <p className="text-sm text-texto-suave">{td.detalle.esperandoRespuesta(vence)}</p>
          )}
        </Tarjeta>
      )}

      {d.estado === "aceptado" && d.contacto && (
        <Tarjeta titulo={td.detalle.coordinar}>
          <p className="text-sm">{td.detalle.coordinarTexto(vence)}</p>
          <p className="text-sm">
            <span className="font-medium">{d.contacto.nombre}</span>
            {d.contacto.es_responsable && ` (${td.detalle.responsable})`}
            <span className="block tabular-nums text-texto-suave">{d.contacto.telefono}</span>
          </p>
          <a
            href={`https://wa.me/${d.contacto.telefono_e164}?text=${encodeURIComponent(td.detalle.mensaje(d.yo, rival, arma))}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${estiloBoton("secundario")} self-start`}
          >
            {td.detalle.whatsapp}
          </a>
        </Tarjeta>
      )}

      {d.estado === "aceptado" && (
        <Tarjeta titulo={td.detalle.asalto}>
          <p className="text-sm">
            {td.detalle.asaltoTexto} {td.detalle.enJuego(conSigno(d.si_gano), conSigno(d.si_pierdo))}
          </p>
          <Link href={`/desafios/${d.id}/asalto`} className={`${estiloBoton()} self-start`}>
            {td.detalle.abrirReloj}
          </Link>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">{td.detalle.cargarAMano}</summary>
            <div className="mt-4">
              <FormResultado id={d.id} retador={retador} desafiado={desafiado} hoy={hoy} />
            </div>
          </details>
        </Tarjeta>
      )}

      {d.ganador && d.motivo && ["informado", "disputa", "confirmado"].includes(d.estado) && (
        <Tarjeta titulo={td.detalle.asalto}>
          <dl className="grid grid-cols-2 gap-4">
            {lados.map((l) => (
              <div key={l.lado}>
                <dt className="flex flex-wrap items-center gap-2 text-sm">
                  {l.nombre}
                  {d.ganador === l.lado && <Chapa tono="verde">{td.detalle.gano}</Chapa>}
                </dt>
                <dd className="text-3xl font-semibold tabular-nums">{l.toques}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-texto-suave">
            {td.detalle.motivos[d.motivo]}
            {d.fecha_asalto && `, ${fechaCorta(d.fecha_asalto)}`}
          </p>
          {d.estado === "confirmado" && d.puntos !== null && <p className="text-sm font-medium">{d.suma ? td.puntos(d.puntos) : td.detalle.noSuma}</p>}
          {d.estado === "disputa" && <Aviso>{td.detalle.enDisputa}</Aviso>}
          {d.estado === "informado" &&
            (d.informe_mio ? (
              <Aviso>{td.detalle.resultadoEnviado}</Aviso>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium">{td.detalle.confirmaResultado}</p>
                <div className="flex flex-wrap gap-3">
                  <FormAccion accion={confirmarResultado.bind(null, d.id, true)}>
                    <Boton>{td.detalle.siCorrecto}</Boton>
                  </FormAccion>
                  <FormAccion accion={confirmarResultado.bind(null, d.id, false)} confirmar={td.detalle.confirmarDisputa}>
                    <Boton variante="peligro">{td.detalle.noCorrecto}</Boton>
                  </FormAccion>
                </div>
              </div>
            ))}
          {d.registro.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">{td.detalle.registro}</summary>
              <ol className="mt-2 flex flex-col gap-1 tabular-nums text-texto-suave">
                {d.registro.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </details>
          )}
        </Tarjeta>
      )}

      {d.estado === "confirmado" && (
        <Tarjeta titulo={td.detalle.resena}>
          {d.resena ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">{td.perfilRival.estrellas(String(d.resena.estrellas))}</span>
              {d.resena.etiquetas.map((e) => (
                <Chapa key={e}>{td.detalle.etiquetas[e] ?? e}</Chapa>
              ))}
            </div>
          ) : (
            <FormResena id={d.id} />
          )}
        </Tarjeta>
      )}

      {(d.estado === "aceptado" || (d.estado === "pendiente" && d.lado === "retador")) && (
        <FormAccion accion={cancelar.bind(null, d.id)} confirmar={td.detalle.confirmarCancelar}>
          <Boton variante="peligro" className="self-start">
            {td.detalle.cancelar}
          </Boton>
        </FormAccion>
      )}
    </div>
  );
}
