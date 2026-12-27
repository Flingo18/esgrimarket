"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useTransition } from "react";

import { useTx } from "@/components/idioma";

type Opciones = { id: string; texto: string }[];

/**
 * País, provincia y ciudad, uno adentro del otro.
 *
 * Al elegir se aplica solo, porque la lista siguiente depende de la anterior.
 * Son campos del formulario de filtros: sin JavaScript, se mandan con "Buscar".
 */
export function FiltroUbicacion({
  valor,
  paises,
  provincias,
  ciudades,
  className,
}: {
  valor: { pais?: string; provincia?: string; ciudad?: string };
  paises: Opciones;
  provincias: Opciones;
  ciudades: Opciones;
  className: string;
}) {
  const tx = useTx();
  const router = useRouter();
  const [cargando, empezar] = useTransition();

  function aplicar(e: ChangeEvent<HTMLSelectElement>) {
    const { name, form } = e.currentTarget;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === "string" && v) params.set(k, v);
    // Lo de adentro del lugar anterior no existe en el nuevo.
    if (name === "pais") params.delete("provincia");
    if (name !== "ciudad") params.delete("ciudad");
    empezar(() => router.push(`/?${params}`, { scroll: false }));
  }

  const Lista = ({ nombre, etiqueta, todas, vacio = "", elegida, opciones }: {
    nombre: string;
    etiqueta: string;
    todas: string;
    vacio?: string;
    elegida?: string;
    opciones: Opciones;
  }) => (
    <select name={nombre} aria-label={etiqueta} defaultValue={elegida ?? vacio} onChange={aplicar} className={className}>
      <option value={vacio}>{todas}</option>
      {opciones.map((o) => (
        <option key={o.id} value={o.id}>
          {o.texto}
        </option>
      ))}
    </select>
  );

  return (
    <fieldset className={`grid gap-2 ${cargando ? "opacity-60" : ""}`}>
      <legend className="mb-1.5 font-bold">{tx("¿Dónde?")}</legend>
      {Lista({ nombre: "pais", etiqueta: tx("País"), todas: tx("Todos los países"), vacio: "todos", elegida: valor.pais, opciones: paises })}
      {valor.pais && provincias.length > 0 && (
        Lista({ nombre: "provincia", etiqueta: tx("Provincia"), todas: tx("Todas las provincias"), elegida: valor.provincia, opciones: provincias })
      )}
      {valor.provincia && ciudades.length > 0 && (
        Lista({ nombre: "ciudad", etiqueta: tx("Ciudad o barrio"), todas: tx("Todas las ciudades y barrios"), elegida: valor.ciudad, opciones: ciudades })
      )}
    </fieldset>
  );
}
