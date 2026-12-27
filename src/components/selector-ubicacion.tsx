"use client";

import { useState } from "react";

import { useTx } from "@/components/idioma";
import { SelectorZonas } from "@/components/selector-zonas";
import { ZONAS } from "@/lib/geo";
import { LISTA_PAISES } from "@/lib/paises";

/**
 * Dónde se entrega: país, provincia y ciudad. Lo usan la publicación y el perfil.
 *
 * En Argentina se marcan zonas de la lista, y puede ser más de una. En otro
 * país se escribe una provincia o estado. El país va como `pais_entrega`:
 * `pais` ya es el del teléfono en estos mismos formularios.
 */
export function SelectorUbicacion({
  nombreZonas,
  inicial,
  requerido = false,
  className,
  alCambiarPais,
}: {
  nombreZonas: string;
  inicial: { pais: string; zonas: string[]; barrio: string | null };
  requerido?: boolean;
  className: string;
  alCambiarPais?: (pais: string) => void;
}) {
  const tx = useTx();
  const [pais, setPais] = useState(inicial.pais);
  const [zonas, setZonas] = useState(inicial.zonas);
  // Con otro país, la provincia y la ciudad de antes no sirven.
  const deAntes = pais === inicial.pais;

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{tx("País")}</span>
        <select
          name="pais_entrega"
          value={pais}
          onChange={(e) => {
            setPais(e.target.value);
            setZonas(e.target.value === inicial.pais ? inicial.zonas : []);
            alCambiarPais?.(e.target.value);
          }}
          className={className}
        >
          {LISTA_PAISES.map((p) => (
            <option key={p.id} value={p.id}>
              {tx(p.nombre)}
            </option>
          ))}
        </select>
      </label>

      {pais === "AR" ? (
        <SelectorZonas key={pais} nombre={nombreZonas} seleccionadas={zonas} alCambiar={setZonas} />
      ) : (
        <label key={pais} className="block">
          <span className="mb-1.5 block text-sm font-medium">{tx("Provincia o estado")}</span>
          <input name={nombreZonas} required={requerido} maxLength={60} defaultValue={deAntes ? (inicial.zonas[0] ?? "") : ""} className={className} />
        </label>
      )}

      {pais === "AR" && zonas.includes("caba") ? (
        <label key="barrio" className="block">
          <span className="mb-1.5 block text-sm font-medium">{tx("Barrio de CABA")}</span>
          <select name="barrio" defaultValue={deAntes ? (inicial.barrio ?? "") : ""} className={className}>
            <option value="">{tx("Sin especificar")}</option>
            {ZONAS.caba.barrios.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
      ) : (
        (pais !== "AR" || zonas.length > 0) && (
          <label key={`ciudad-${pais}`} className="block">
            <span className="mb-1.5 block text-sm font-medium">{tx("Ciudad")}</span>
            <input
              name="barrio"
              required={requerido && pais !== "AR"}
              maxLength={60}
              defaultValue={deAntes && !inicial.zonas.includes("caba") ? (inicial.barrio ?? "") : ""}
              className={className}
            />
          </label>
        )
      )}
    </div>
  );
}
