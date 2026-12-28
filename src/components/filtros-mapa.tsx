"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useTransition } from "react";

import { useTx } from "@/components/idioma";

type Opcion = { id: string; texto: string };
export type CampoMapa = {
  nombre: string;
  etiqueta: string;
  todas: string;
  valor?: string;
  opciones: Opcion[];
  grupos?: { titulo: string; opciones: Opcion[] }[];
};

const CAMPO = "papel min-h-11 w-full min-w-0 rounded-xl px-3.5 text-base";

/** Se aplican al elegir: el talle depende del producto y los números, de todo. */
export function FiltrosMapa({ campos }: { campos: CampoMapa[] }) {
  const tx = useTx();
  const router = useRouter();
  const [cargando, empezar] = useTransition();

  function aplicar(e: ChangeEvent<HTMLSelectElement>) {
    const { name, form } = e.currentTarget;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === "string" && v) params.set(k, v);
    // Un guante 8 no dice nada del talle de una careta.
    if (name === "que") params.delete("talle");
    empezar(() => router.push(`/mapa?${params}`, { scroll: false }));
  }

  const lista = (opciones: Opcion[]) =>
    opciones.map((o) => (
      <option key={o.id} value={o.id}>
        {o.texto}
      </option>
    ));

  return (
    <form className={`mt-4 grid grid-cols-2 gap-2 ${cargando ? "opacity-60" : ""}`}>
      <input type="hidden" name="ver" value="productos" />
      {campos.map((c, i) => (
        <select
          // Con `key` por valor: no están controlados y "Atrás" los dejaba viejos.
          key={`${c.nombre}:${c.valor ?? ""}`}
          name={c.nombre}
          aria-label={c.etiqueta}
          defaultValue={c.valor ?? ""}
          onChange={aplicar}
          className={`${CAMPO} ${i === 0 ? "col-span-2" : ""}`}
        >
          <option value="">{c.todas}</option>
          {lista(c.opciones)}
          {c.grupos?.map((g) => (
            <optgroup key={g.titulo} label={g.titulo}>
              {lista(g.opciones)}
            </optgroup>
          ))}
        </select>
      ))}
      <noscript className="col-span-2">
        <button type="submit" className="min-h-11 w-full rounded-xl bg-white px-4 font-extrabold text-tinta">
          {tx("Filtrar")}
        </button>
      </noscript>
    </form>
  );
}
