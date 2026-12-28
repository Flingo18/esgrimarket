"use client";

import { useTx } from "@/components/idioma";
import { divIcon } from "leaflet";
import { Circle, MapContainer, Marker, Popup, TileLayer } from "react-leaflet";

import { RADIO_DISPLAY_M } from "@/lib/geo";
import type { Encuadre } from "@/lib/paises";

import "leaflet/dist/leaflet.css";

export type SalaMapa = {
  id: string;
  nombre: string;
  direccion: string | null;
  barrio: string | null;
  telefono: string | null;
  lat: number;
  lng: number;
};

/**
 * Un punto de entrega, con todo lo que se entrega ahí.
 *
 * Agrupado y no una publicación por círculo: quien tiene veinte cosas y las
 * entrega siempre en el mismo lugar dibujaría veinte círculos idénticos, uno
 * encima del otro, y se vería uno solo con los demás tapados debajo.
 */
export type ZonaMapa = {
  id: string;
  lat: number;
  lng: number;
  /** Cada uno con todos sus talles adentro, ya escrito para leer. */
  productos: { id: string; titulo: string; detalle: string; precio: string }[];
};

/**
 * Icono dibujado en HTML en vez de una imagen.
 *
 * Los marcadores que trae Leaflet apuntan a archivos .png por ruta relativa,
 * que los bundlers rompen: es el bug clásico del "marcador invisible". Un
 * divIcon no depende de ningún archivo y además se puede pintar con las
 * variables de color del sitio.
 */
const iconoSala = divIcon({
  className: "",
  html: `<div style="
    width:26px;height:26px;border-radius:50% 50% 50% 0;
    background:var(--acento);transform:rotate(-45deg);
    border:2px solid var(--fondo);box-shadow:0 1px 4px rgba(0,0,0,.4);
  "></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 26],
  popupAnchor: [0, -26],
});

export default function Mapa({
  salas,
  zonas,
  encuadre,
}: {
  salas: SalaMapa[];
  zonas: ZonaMapa[];
  encuadre: Encuadre;
}) {
  const tx = useTx();
  return (
    <MapContainer
      // Con productos, el mapa abre justo donde están.
      {...(zonas.length > 0
        ? {
            bounds: zonas.map((z): [number, number] => [z.lat, z.lng]),
            boundsOptions: { padding: [48, 48], maxZoom: 13 },
          }
        : { center: [encuadre.centro.lat, encuadre.centro.lng], zoom: encuadre.zoom })}
      scrollWheelZoom={false}
      className="h-[60vh] lg:h-[70vh] min-h-90 w-full rounded-2xl z-0"
    >
      <TileLayer
        // OpenStreetMap: sin API key y sin tarjeta. La atribución es
        // obligatoria por licencia, no es decorativa.
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />

      {salas.map((s) => (
        <Marker key={s.id} position={[s.lat, s.lng]} icon={iconoSala}>
          <Popup>
            <strong>{s.nombre}</strong>
            {s.direccion && (
              <>
                <br />
                {s.direccion}
                {s.barrio && !s.direccion.trim().endsWith(s.barrio) ? `, ${s.barrio}` : ""}
              </>
            )}
            {s.telefono && (
              <>
                <br />
                <a href={`tel:${s.telefono.replace(/\D/g, "")}`}>{s.telefono}</a>
              </>
            )}
            <br />
            {/* Coordenadas y no la dirección escrita: el punto es exacto y no
                depende de que Google interprete bien "Rivera Indarte 3079".
                Con api=1 abre la app de Maps en el celular, no el navegador. */}
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              <strong>{tx("Cómo llegar")}</strong>
            </a>
            <br />
            <a href={`/salas/${s.id}/corregir`}>{tx("¿Falta un dato o está mal?")}</a>
          </Popup>
        </Marker>
      ))}

      {/* Zonas de retiro: un círculo, nunca una chinche. El punto ya viene
          corrido al azar desde el navegador de quien publicó. */}
      {zonas.map((z) => (
        <Circle
          key={z.id}
          center={[z.lat, z.lng]}
          radius={RADIO_DISPLAY_M}
          pathOptions={{
            color: "var(--precio)",
            fillColor: "var(--precio)",
            fillOpacity: 0.12,
            weight: 1.5,
          }}
        >
          <Popup>
            <strong>
              {z.productos.length === 1
                ? tx("Zona aproximada de entrega")
                : tx("{0} productos se entregan acá", z.productos.length)}
            </strong>
            {/* Con altura fija y barra: veinte productos no entran en el globo. */}
            <ul className="mt-1.5 max-h-52 w-56 divide-y divide-borde overflow-y-auto pr-2">
              {z.productos.map((p) => (
                <li key={p.id} className="py-1.5">
                  <a href={`/p/${p.id}`} className="block">
                    <strong className="block">{p.titulo}</strong>
                    <span className="block text-texto-suave">{p.detalle}</span>
                    <span className="block font-bold text-texto">{p.precio}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Popup>
        </Circle>
      ))}
    </MapContainer>
  );
}
