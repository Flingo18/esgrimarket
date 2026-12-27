"use client";

import { useTx } from "@/components/idioma";
import { useActionState } from "react";

import { guardarPerfil } from "@/acciones/perfil";
import { SelectorUbicacion } from "@/components/selector-ubicacion";
import type { Lugar } from "@/lib/ubicacion";
import { CampoTelefono } from "@/components/campo-telefono";
import type { PaisId } from "@/lib/whatsapp";

const CAMPO =
  "w-full rounded-lg border border-borde bg-fondo-elevado px-3 py-2.5 " +
  "outline-none focus:border-acento";

type Sala = { id: string; nombre: string; barrio: string | null };

export function FormularioPerfil({
  nombre,
  telefono,
  pais,
  salaId,
  salas,
  lugar,
}: {
  nombre: string;
  telefono: string;
  pais: PaisId;
  salaId: string;
  salas: Sala[];
  lugar: Lugar;
}) {
  const tx = useTx();
  const [estado, accion, guardando] = useActionState(guardarPerfil, {});

  return (
    <form action={accion} className="space-y-5">
      <div>
        <label htmlFor="nombre" className="block text-sm font-medium mb-1.5">
          {tx("Tu nombre")}
        </label>
        <input
          id="nombre"
          name="nombre"
          defaultValue={nombre}
          maxLength={60}
          placeholder={tx("Como te conocen en la sala")}
          className={CAMPO}
        />
      </div>

      <div>
        <label htmlFor="telefono" className="block text-sm font-medium mb-1.5">
          {tx("Tu WhatsApp")}
        </label>
        <CampoTelefono
          valorInicial={telefono}
          paisInicial={pais}
          className={CAMPO}
        />
        <p className="text-xs text-texto-suave mt-1">
          {tx("Se carga una sola vez y se usa en todas tus publicaciones. Nunca se muestra en la página: aparece detrás de un botón.")}
        </p>
      </div>

      {/*
        Vive en el perfil y no en cada publicación: alguien que entrena en
        zona norte pero vive en Palermo entrega en los dos lados siempre, y
        no tiene por qué repetirlo en cada aviso.
      */}
      <div>
        <p className="font-medium mb-3">{tx("¿De dónde sos y dónde entregás?")}</p>
        {/* `key`: al guardar vuelve con lo que quedó en la base. */}
        <SelectorUbicacion key={JSON.stringify(lugar)} nombreZonas="zonas_entrega" inicial={lugar} className={CAMPO} />
        <p className="text-xs text-texto-suave mt-1">
          {tx("Con esto te mostramos primero lo que está cerca tuyo, y viene puesto en cada publicación nueva.")}
        </p>
      </div>

      {salas.length > 0 && (
        <div>
          <label htmlFor="sala_id" className="block text-sm font-medium mb-1.5">
            {tx("Tu sala")}
          </label>
          <select id="sala_id" name="sala_id" defaultValue={salaId} className={CAMPO}>
            <option value="">{tx("Sin especificar")}</option>
            {salas.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
                {s.barrio ? ` — ${s.barrio}` : ""}
              </option>
            ))}
          </select>
          <a
            href="/salas/proponer"
            className="mt-2 inline-block rounded-lg border border-acento text-acento text-sm px-3 py-1.5 hover:bg-acento-suave"
          >
            {tx("+ Agregar mi sala")}
          </a>
        </div>
      )}

      {estado.error && <p className="text-sm text-alerta">{tx(estado.error)}</p>}
      {estado.ok && <p className="text-sm text-precio">{tx("Guardado.")}</p>}

      <button
        type="submit"
        disabled={guardando}
        className="rounded-lg bg-acento text-acento-texto font-medium px-5 py-2.5 hover:opacity-90 disabled:opacity-50"
      >
        {guardando ? tx("Guardando…") : tx("Guardar cambios")}
      </button>
    </form>
  );
}
