"use client";

import { useTx } from "@/components/idioma";
import { divIcon } from "leaflet";
import { Circle, MapContainer, Marker, Popup, TileLayer } from "react-leaflet";

import { CARETA_EN_PIN, TRAZOS } from "@/components/logo";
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
  publicaciones: { id: string; titulo: string }[];
};

/**
 * Icono dibujado en HTML en vez de una imagen.
 *
 * Los marcadores que trae Leaflet apuntan a archivos .png por ruta relativa,
 * que los bundlers rompen: es el bug clásico del "marcador invisible". Un
 * divIcon no depende de ningún archivo y además se puede pintar con las
 * variables de color del sitio. Es el pin del logo, con borde azul para que se
 * despegue de las rutas naranjas del mapa.
 */
const iconoSala = divIcon({
  className: "",
  html: `<svg viewBox="2 -2 60 69" width="33" height="38" style="display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))">
    <path d="${TRAZOS.pin}" fill="var(--coral)" stroke="var(--album)" stroke-width="4" stroke-linejoin="round"/>
    <g transform="${CARETA_EN_PIN}" fill="#fff">
      <path d="${TRAZOS.babera}"/><path d="${TRAZOS.careta}"/>
      <path d="${TRAZOS.cara}" fill="var(--album)"/>
      <path d="${TRAZOS.malla}" fill="none" stroke="#fff" stroke-width="2.4"/>
    </g>
  </svg>`,
  iconSize: [33, 38],
  iconAnchor: [16, 37],
  popupAnchor: [0, -34],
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
      center={[encuadre.centro.lat, encuadre.centro.lng]}
      zoom={encuadre.zoom}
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
              {z.publicaciones.length === 1
                ? z.publicaciones[0].titulo
                : tx("{0} publicaciones se entregan acá", z.publicaciones.length)}
            </strong>
            <br />
            {tx("Zona aproximada de entrega")}
            {z.publicaciones.length === 1 ? (
              <>
                <br />
                <a href={`/p/${z.publicaciones[0].id}`}>{tx("Ver publicación")}</a>
              </>
            ) : (
              // Una lista corta y con tope: el globo del mapa es chico y
              // veinte renglones lo vuelven inusable.
              <ul style={{ margin: "6px 0 0", paddingLeft: 16 }}>
                {z.publicaciones.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <a href={`/p/${p.id}`}>{p.titulo}</a>
                  </li>
                ))}
                {z.publicaciones.length > 6 && (
                  <li>{tx("y")} {z.publicaciones.length - 6} {tx("más")}</li>
                )}
              </ul>
            )}
          </Popup>
        </Circle>
      ))}
    </MapContainer>
  );
}
