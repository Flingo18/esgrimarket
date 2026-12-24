import type { Metadata } from "next";
import Link from "next/link";
import { CamposResultado } from "@/app/desafios/[id]/formularios";
import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Chapa, fechaCorta, Tarjeta, Vacio } from "@/components/desafios/ui";
import { leer, requerirAdmin } from "@/lib/desafios/datos";
import type { Arma, Lado, Motivo } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";
import { anular, cerrarReporte, resolver, suspender } from "./acciones";

export const metadata: Metadata = { title: "Administrar desafíos" };

type Panel = {
  totales: { esgrimistas: number; menores: number; confirmados: number };
  disputas: {
    id: string;
    arma: Arma;
    fecha_asalto: string;
    retador: string | null;
    desafiado: string | null;
    ganador: Lado;
    toques_retador: number;
    toques_desafiado: number;
    motivo: Motivo;
    informo: Lado;
    registro: string[];
  }[];
  reportes: { autor_id: string; sobre_id: string; motivo: string; creado_en: string; autor: string | null; sobre: string | null; suspendido: boolean }[];
  suspendidos: { id: string; nombre: string }[];
};

export default async function AdminDesafiosPage() {
  await requerirAdmin();
  const t = TEXTOS;
  const [p] = await Promise.all([leer<Panel>("admin_desafios")]);
  const td = t.desafios;
  const ta = td.admin;
  const lista = "divide-y divide-borde text-sm";

  return (
      <div data-clarity-mask="true" className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
        <Link href="/admin" className="text-sm text-acento underline">
          Volver a Administración
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{ta.titulo}</h1>
          <p className="text-sm text-texto-suave">{ta.totales(p.totales.esgrimistas, p.totales.menores, p.totales.confirmados)}</p>
        </div>

        <Tarjeta titulo={ta.disputas}>
          {p.disputas.length === 0 && <Vacio>{ta.sinDisputas}</Vacio>}
          <ul className={lista}>
            {p.disputas.map((d) => {
              const retador = d.retador ?? td.baja;
              const desafiado = d.desafiado ?? td.baja;
              return (
                <li key={d.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
                  <p>
                    <span className="font-medium">
                      {retador} {td.inicio.contra(desafiado)}
                    </span>
                    <span className="block text-texto-suave">
                      {t.comun.armas[d.arma]}, {fechaCorta(d.fecha_asalto)}. {ta.cargo(d.informo === "retador" ? retador : desafiado)}
                    </span>
                  </p>
                  {d.registro.length > 0 && (
                    <details>
                      <summary className="cursor-pointer">{td.detalle.registro}</summary>
                      <ol className="mt-2 tabular-nums text-texto-suave">
                        {d.registro.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ol>
                    </details>
                  )}
                  <FormAccion accion={resolver.bind(null, d.id)}>
                    <CamposResultado
                      retador={retador}
                      desafiado={desafiado}
                      inicial={{ ganador: d.ganador, toques_retador: String(d.toques_retador), toques_desafiado: String(d.toques_desafiado), motivo: d.motivo }}
                    />
                    <Boton className="self-start">{ta.decidir}</Boton>
                  </FormAccion>
                  <FormAccion accion={anular.bind(null, d.id)} confirmar={ta.confirmarAnular}>
                    <Boton variante="peligro" className="self-start">
                      {ta.anular}
                    </Boton>
                  </FormAccion>
                </li>
              );
            })}
          </ul>
        </Tarjeta>

        <Tarjeta titulo={ta.reportes}>
          {p.reportes.length === 0 && <Vacio>{ta.sinReportes}</Vacio>}
          <ul className={lista}>
            {p.reportes.map((r) => (
              <li key={r.autor_id + r.sobre_id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <p>
                  <span className="font-medium">{ta.reporto(r.autor ?? td.baja, r.sobre ?? td.baja)}</span>
                  <span className="block text-texto-suave">
                    {td.perfilRival.motivos[r.motivo] ?? r.motivo}, {fechaCorta(r.creado_en)}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {r.suspendido ? (
                    <Chapa tono="rojo">{td.inicio.suspendido}</Chapa>
                  ) : (
                    r.sobre && (
                      <FormAccion accion={suspender.bind(null, r.sobre_id, true)} confirmar={ta.confirmarSuspender(r.sobre)}>
                        <Boton variante="peligro">{ta.suspender}</Boton>
                      </FormAccion>
                    )
                  )}
                  <FormAccion accion={cerrarReporte.bind(null, r.autor_id, r.sobre_id)}>
                    <Boton variante="secundario">{ta.cerrar}</Boton>
                  </FormAccion>
                </div>
              </li>
            ))}
          </ul>
        </Tarjeta>

        {p.suspendidos.length > 0 && (
          <Tarjeta titulo={ta.suspendidos}>
            <ul className={lista}>
              {p.suspendidos.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="font-medium">{s.nombre}</span>
                  <FormAccion accion={suspender.bind(null, s.id, false)}>
                    <Boton variante="secundario">{ta.levantar}</Boton>
                  </FormAccion>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}
      </div>
  );
}
