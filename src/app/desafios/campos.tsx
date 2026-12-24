"use client";

import Link from "next/link";
import { useState } from "react";
import { FormAccion } from "@/components/desafios/form-accion";
import { CampoTelefono } from "@/components/campo-telefono";
import { Aviso, Boton, Campo, Casilla, estiloBoton, Selector } from "@/components/desafios/ui";
import { ARMAS } from "@/lib/desafios/tipos";
import { TEXTOS } from "@/lib/desafios/textos";
import type { PaisId } from "@/lib/whatsapp";
import { guardarPerfil, registrar } from "./acciones";

function CampoArmas({ elegidas = [], error }: { elegidas?: string[]; error?: string }) {
  const t = TEXTOS;
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1 font-medium">{t.desafios.registro.armas}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {ARMAS.map((a) => (
          <Casilla key={a} name="armas" value={a} etiqueta={t.comun.armas[a]} defaultChecked={elegidas.includes(a)} />
        ))}
      </div>
      {error && <span className="text-xs text-alerta">{error}</span>}
    </fieldset>
  );
}

type Opcion = { valor: string; texto: string };

const conVacia = (salas: Opcion[]) => [{ valor: "", texto: TEXTOS.desafios.registro.salaElegir }, ...salas];

const SalaNueva = () => (
  <Link href="/salas/proponer" className={`${estiloBoton("link")} self-start`}>
    {TEXTOS.desafios.registro.salaNueva}
  </Link>
);

function Whatsapp({ ayuda, valor, pais, error }: { ayuda: string; valor: string; pais: PaisId; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{TEXTOS.desafios.registro.telefono}</span>
      <CampoTelefono
        valorInicial={valor}
        paisInicial={pais}
        requerido
        className="min-w-0 rounded-lg border border-borde bg-fondo-elevado px-3 py-2.5 outline-none focus:border-acento"
      />
      <span className="text-xs text-texto-suave">{ayuda}</span>
      {error && <span className="text-xs text-alerta">{error}</span>}
    </div>
  );
}

export function FormRegistro({
  salas,
  soloMenor,
  menor: menorInicial,
  adulto,
  telefono,
  pais,
}: {
  salas: Opcion[];
  /** La persona ya se registró a sí misma. */
  soloMenor: boolean;
  menor: boolean;
  adulto?: string;
  telefono: string;
  pais: PaisId;
}) {
  const t = TEXTOS.desafios.registro;
  const [menor, setMenor] = useState(menorInicial || soloMenor);
  const [v, setV] = useState<Record<string, string>>({ adulto: adulto ?? "" });
  const [armas, setArmas] = useState<string[]>([]);
  const campo = (k: string) => ({
    name: k,
    value: v[k] ?? "",
    onChange: (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value })),
  });
  return (
    // React vacía el formulario al volver la acción: si hubo un error, se perdería lo escrito.
    <div onReset={(e) => e.preventDefault()}>
      <FormAccion accion={registrar} className="flex flex-col gap-5">
        {({ campos, pendiente }) => (
          <>
            {soloMenor ? (
              <input type="hidden" name="para" value="menor" />
            ) : (
              <fieldset className="flex flex-col gap-2 text-sm">
                <legend className="mb-1 font-medium">{t.para}</legend>
                {[
                  { valor: "yo", texto: t.paraMi, si: !menor },
                  { valor: "menor", texto: t.paraMenor, si: menor },
                ].map((o) => (
                  <label key={o.valor} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="para"
                      value={o.valor}
                      checked={o.si}
                      onChange={() => setMenor(o.valor === "menor")}
                      className="h-4 w-4 accent-acento"
                    />
                    {o.texto}
                  </label>
                ))}
              </fieldset>
            )}
            {menor && <Aviso>{t.comoFunciona}</Aviso>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta={t.nombre} required maxLength={60} error={campos.nombre} {...campo("nombre")} />
              <Campo etiqueta={t.apellido} required maxLength={60} error={campos.apellido} {...campo("apellido")} />
            </div>
            <Campo etiqueta={t.nacimiento} type="date" required ayuda={t.nacimientoAyuda} error={campos.nacimiento} {...campo("nacimiento")} />
            <fieldset className="flex flex-col gap-2 text-sm">
              <legend className="mb-1 font-medium">{t.armas}</legend>
              <ArmasControladas elegidas={armas} cambiar={setArmas} />
              {campos.armas && <span className="text-xs text-alerta">{campos.armas}</span>}
            </fieldset>
            <Selector etiqueta={t.sala} opciones={conVacia(salas)} {...campo("sala")} />
            <SalaNueva />
            {menor && <Campo etiqueta={t.adulto} autoComplete="name" required maxLength={120} error={campos.adulto} {...campo("adulto")} />}
            <Whatsapp ayuda={menor ? t.telefonoAyudaMenor : t.telefonoAyuda} valor={telefono} pais={pais} error={campos.telefono} />
            <div className="flex flex-col gap-1">
              <Casilla key={String(menor)} name="acepta" value="si" required etiqueta={menor ? t.aceptaMenor : t.aceptaMi} />
              {campos.acepta && <span className="text-xs text-alerta">{campos.acepta}</span>}
            </div>
            <Boton disabled={pendiente} className="self-start">
              {menor ? t.crearMenor : t.crear}
            </Boton>
          </>
        )}
      </FormAccion>
    </div>
  );
}

function ArmasControladas({ elegidas, cambiar }: { elegidas: string[]; cambiar: (a: string[]) => void }) {
  const t = TEXTOS;
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      {ARMAS.map((a) => (
        <Casilla
          key={a}
          name="armas"
          value={a}
          etiqueta={t.comun.armas[a]}
          checked={elegidas.includes(a)}
          onChange={(e) => cambiar(e.target.checked ? [...elegidas, a] : elegidas.filter((x) => x !== a))}
        />
      ))}
    </div>
  );
}

export function FormPerfil({
  id,
  armas,
  salaId,
  salas,
  telefono,
  pais,
  menor,
}: {
  id: string;
  armas: string[];
  salaId: string | null;
  salas: Opcion[];
  telefono: string;
  pais: PaisId;
  menor: boolean;
}) {
  const t = TEXTOS;
  const tr = t.desafios.registro;
  return (
    <div onReset={(e) => e.preventDefault()}>
      <FormAccion accion={guardarPerfil.bind(null, id)}>
        {({ campos, pendiente }) => (
          <>
            <CampoArmas elegidas={armas} error={campos.armas} />
            <Selector etiqueta={tr.sala} name="sala" defaultValue={salaId ?? ""} opciones={conVacia(salas)} />
            <SalaNueva />
            <Whatsapp ayuda={menor ? tr.telefonoAyudaMenor : tr.telefonoAyuda} valor={telefono} pais={pais} error={campos.telefono} />
            <Boton disabled={pendiente} className="self-start">
              {pendiente ? t.comun.acciones.guardando : t.comun.acciones.guardar}
            </Boton>
          </>
        )}
      </FormAccion>
    </div>
  );
}
