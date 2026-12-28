"use client";

import { Txt } from "@/components/idioma";
import dynamic from "next/dynamic";

import type { Encuadre } from "@/lib/paises";

import type { SalaMapa, ZonaMapa } from "./mapa";

/**
 * Leaflet toca `window` al importarse, así que no puede renderizarse en el
 * servidor. `ssr: false` sólo se puede usar desde un componente de cliente,
 * y de ahí que exista este envoltorio.
 */
const Mapa = dynamic(() => import("./mapa"), {
  ssr: false,
  loading: () => (
    <div className="h-[60vh] lg:h-[70vh] min-h-90 w-full rounded-2xl bg-fondo-sutil grid place-items-center text-texto-suave">
      <Txt>Cargando el mapa…</Txt>
    </div>
  ),
});

export function MapaCargador(props: { salas: SalaMapa[]; zonas: ZonaMapa[]; encuadre: Encuadre }) {
  // Leaflet sólo mira el centro al crearse: con otra `key` se arma de nuevo.
  const { centro, zoom } = props.encuadre;
  const puntos = props.zonas.map((z) => z.id).join("|");
  return <Mapa key={`${centro.lat},${centro.lng},${zoom},${puntos}`} {...props} />;
}
