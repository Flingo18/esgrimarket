"use client";

import { useState } from "react";
import { FormAccion } from "@/components/desafios/form-accion";
import { Boton, Campo, Casilla, Selector } from "@/components/desafios/ui";
import { ETIQUETAS, MOTIVOS } from "@/lib/desafios/tipos";
import { useTextos } from "@/components/idioma";
import { informar, resenar } from "../acciones";

export function CamposResultado({ retador, desafiado, inicial }: { retador: string; desafiado: string; inicial?: Record<string, string> }) {
  const t = useTextos().desafios.detalle;
  const [v, setV] = useState<Record<string, string>>({ ganador: "", toques_retador: "", toques_desafiado: "", motivo: "toques", ...inicial });
  const campo = (k: string) => ({
    name: k,
    value: v[k],
    required: true,
    onChange: (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value })),
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta={t.toquesDe(retador)} type="number" inputMode="numeric" min={0} max={15} {...campo("toques_retador")} />
      <Campo etiqueta={t.toquesDe(desafiado)} type="number" inputMode="numeric" min={0} max={15} {...campo("toques_desafiado")} />
      <Selector
        etiqueta={t.gano}
        opciones={[
          { valor: "", texto: "" },
          { valor: "retador", texto: retador },
          { valor: "desafiado", texto: desafiado },
        ]}
        {...campo("ganador")}
      />
      <Selector etiqueta={t.comoTermino} opciones={MOTIVOS.map((m) => ({ valor: m, texto: t.motivos[m] }))} {...campo("motivo")} />
    </div>
  );
}

export function FormResultado({ id, retador, desafiado, hoy }: { id: string; retador: string; desafiado: string; hoy: string }) {
  const t = useTextos();
  return (
    <div onReset={(e) => e.preventDefault()}>
      <FormAccion accion={informar.bind(null, id)}>
        {({ pendiente }) => (
          <>
            <CamposResultado retador={retador} desafiado={desafiado} />
            <Campo etiqueta={t.desafios.detalle.fecha} name="fecha" type="date" max={hoy} defaultValue={hoy} required />
            <Boton disabled={pendiente} className="self-start">
              {pendiente ? t.comun.acciones.enviando : t.desafios.detalle.enviarResultado}
            </Boton>
          </>
        )}
      </FormAccion>
    </div>
  );
}

export function FormResena({ id }: { id: string }) {
  const t = useTextos().desafios.detalle;
  return (
    <FormAccion accion={resenar.bind(null, id)}>
      {({ pendiente }) => (
        <>
          <p className="text-sm text-texto-suave">{t.resenaAyuda}</p>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 font-medium">{t.estrellas}</legend>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <label
                  key={n}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-borde font-medium has-checked:border-acento has-checked:bg-acento has-checked:text-acento-texto has-focus-visible:outline-2 has-focus-visible:outline-acento"
                >
                  <input type="radio" name="estrellas" value={n} required className="sr-only" />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {ETIQUETAS.map((e) => (
              <Casilla key={e} name="etiquetas" value={e} etiqueta={t.etiquetas[e]} />
            ))}
          </div>
          <Boton disabled={pendiente} className="self-start">
            {t.dejarResena}
          </Boton>
        </>
      )}
    </FormAccion>
  );
}
