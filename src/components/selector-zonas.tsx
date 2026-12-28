"use client";

import { useTx } from "@/components/idioma";
import { useState } from "react";

import { ZONAS_AMBA, ZONAS_PAISES, ZONAS_PROVINCIAS, esZonaPais } from "@/lib/geo";

/**
 * Selector de zonas de entrega: el país y, si es Argentina, dónde.
 *
 * Es un país por publicación, porque cada uno sale en su Instagram.
 *
 * El AMBA queda siempre a la vista y las 23 provincias detrás de un botón:
 * son 27 opciones en total, y para la enorme mayoría de la gente la respuesta
 * está en las cuatro primeras. Mostrarlas todas de una convierte una decisión
 * de dos segundos en un muro de casillas.
 */
export function SelectorZonas({
  nombre,
  seleccionadas,
  alCambiar,
}: {
  nombre: string;
  seleccionadas: string[];
  alCambiar: (zonas: string[]) => void;
}) {
  const tx = useTx();
  const hayProvinciaElegida = ZONAS_PROVINCIAS.some(([id]) =>
    seleccionadas.includes(id),
  );
  const [verTodo, setVerTodo] = useState(hayProvinciaElegida);

  const alternar = (id: string, marcada: boolean) =>
    alCambiar(
      marcada ? [...seleccionadas, id] : seleccionadas.filter((x) => x !== id),
    );

  const Casilla = ({ id, label }: { id: string; label: string }) => (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={nombre}
        value={id}
        checked={seleccionadas.includes(id)}
        onChange={(e) => alternar(id, e.target.checked)}
        className="size-4 accent-[var(--acento)]"
      />
      <span>{label}</span>
    </label>
  );

  const pais = seleccionadas.find(esZonaPais) ?? "";

  return (
    <div className="space-y-3">
      <select
        aria-label={tx("País")}
        data-campo={nombre}
        value={pais}
        onChange={(e) => alCambiar(e.target.value ? [e.target.value] : [])}
        className="min-h-11 w-full rounded-xl border border-texto-suave/50 bg-fondo-elevado px-3.5 text-base outline-none focus:border-acento"
      >
        <option value="">{tx("Argentina")}</option>
        {Object.entries(ZONAS_PAISES).map(([id, z]) => (
          <option key={id} value={id}>{tx(z.label)}</option>
        ))}
      </select>

      {pais ? (
        <input type="hidden" name={nombre} value={pais} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            {ZONAS_AMBA.map(([id, z]) => (
              <Casilla key={id} id={id} label={tx(z.label)} />
            ))}
          </div>

          {!verTodo ? (
            <button
              type="button"
              onClick={() => setVerTodo(true)}
              className="text-sm text-acento underline"
            >
              {tx("¿Estás en otra provincia?")}
            </button>
          ) : (
            <div className="rounded-lg border border-borde p-3">
              <p className="text-xs text-texto-suave mb-2">{tx("Resto del país")}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ZONAS_PROVINCIAS.map(([id, z]) => (
                  <Casilla key={id} id={id} label={tx(z.label)} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
