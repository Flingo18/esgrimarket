"use client";

import { useTx } from "@/components/idioma";
import { useState } from "react";

import { ModalTorneo, type TorneoDetalle } from "./modal-torneo";
import type { CorreccionConCambios } from "@/lib/correcciones";
import { ARMAS } from "@/lib/taxonomy";
import {
  diasHasta,
  nombreOrganizador,
  partes,
  rangoDeFechas,
} from "@/lib/torneos";

const MES_CORTO = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

/** El día, en grande, donde la figurita de un producto lleva la foto. */
function Fecha({ inicio }: { inicio: string | null }) {
  const tx = useTx();
  const caja =
    "grid size-20 shrink-0 content-center justify-items-center rounded-lg text-center sm:size-24";
  if (!inicio) {
    return (
      <span aria-hidden="true" className={`${caja} border-[3px] border-dashed border-borde text-sm text-texto-suave`}>
        {tx("Sin fecha")}
      </span>
    );
  }
  const { dia, mes } = partes(inicio);
  return (
    <span aria-hidden="true" className={`${caja} bg-figurita-foto`}>
      <span className="text-4xl sm:text-5xl font-black leading-none tracking-[-0.03em] tabular-nums">
        {dia}
      </span>
      <span className="mt-1 font-bold leading-none">{tx(MES_CORTO[mes])}</span>
    </span>
  );
}

/**
 * Listado de torneos. Abre la misma ficha que el calendario, para que tocar
 * un torneo haga siempre lo mismo, se llegue desde donde se llegue.
 */
export function ListaTorneos({
  torneos,
  correcciones,
}: {
  torneos: TorneoDetalle[];
  correcciones?: Map<string, CorreccionConCambios[]>;
}) {
  const tx = useTx();
  // Se guarda el id y no el torneo: después de avalar una corrección el
  // servidor devuelve datos nuevos, y una copia guardada en el estado
  // seguiría mostrando el aval que la persona acaba de dar como si no
  // hubiera pasado.
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const abierto = torneos.find((t) => t.id === abiertoId) ?? null;

  return (
    <>
      <ul className="mt-4 grid gap-3 sm:gap-5 lg:grid-cols-2">
        {torneos.map((t) => {
          const dias = t.cierre_inscripcion ? diasHasta(t.cierre_inscripcion) : null;
          const pendientes = correcciones?.get(t.id)?.length ?? 0;
          return (
            <li key={t.id} className="grid">
              <button
                type="button"
                onClick={() => setAbiertoId(t.id)}
                className="papel figurita flex w-full items-start gap-3 rounded-2xl p-2.5 pr-4 text-left sm:gap-4"
              >
                <Fecha inicio={t.fecha_inicio} />

                <span className="min-w-0 flex-1 py-1">
                  <span className="block text-lg sm:text-xl font-extrabold leading-[1.12] text-balance">
                    {t.nombre}
                  </span>
                  <span className="mt-1.5 block font-bold">
                    {t.fecha_inicio
                      ? rangoDeFechas(t.fecha_inicio, t.fecha_fin, tx)
                      : tx("Fecha a confirmar")}
                  </span>
                  <span className="block text-sm text-texto-suave">
                    {[nombreOrganizador(t.federacion, t.salas?.nombre, tx), t.lugar]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {t.armas && t.armas.length > 0 && (
                    <span className="mt-1 block text-sm">
                      {t.armas.map((a) => tx(ARMAS[a as keyof typeof ARMAS] ?? a)).join(", ")}
                    </span>
                  )}
                  {t.categorias && t.categorias.length > 0 && (
                    <span className="mt-1 block text-sm text-texto-suave">
                      {t.categorias.map((c) => c.nombre).join(", ")}
                    </span>
                  )}
                  {dias !== null && (
                    <span
                      className={`mt-1.5 block text-sm ${
                        dias >= 0 && dias <= 10 ? "font-bold text-alerta" : "text-texto-suave"
                      }`}
                    >
                      {dias < 0
                        ? tx("Inscripción cerrada")
                        : dias === 0
                          ? tx("La inscripción cierra hoy")
                          : tx("Cierra la inscripción en {0} {1}", dias, dias === 1 ? tx("día") : tx("días"))}
                    </span>
                  )}
                  {pendientes > 0 && (
                    <span className="mt-1.5 block text-sm font-bold text-enlace">
                      {pendientes === 1
                        ? tx("1 corrección propuesta")
                        : tx("{0} correcciones propuestas", pendientes)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <ModalTorneo
        torneo={abierto}
        correcciones={abierto ? correcciones?.get(abierto.id) : undefined}
        alCerrar={() => setAbiertoId(null)}
      />
    </>
  );
}
