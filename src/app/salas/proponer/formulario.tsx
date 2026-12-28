"use client";

import { Txt, useTx } from "@/components/idioma";
import dynamic from "next/dynamic";
import { useActionState, useState } from "react";

import { actualizarSala, proponerSala } from "@/acciones/salas";
import { ZONAS, ZONAS_AMBA, ZONAS_PROVINCIAS, type Punto } from "@/lib/geo";
import { regionalesDe } from "@/lib/torneos";
import { LISTA_PAISES, PAISES_SALAS, esPaisSala, nombrePais, type PaisSalaId } from "@/lib/paises";

const CAMPO =
  "w-full rounded-lg border border-borde bg-fondo-elevado px-3 py-2.5 " +
  "outline-none focus:border-acento";

const MapaSelector = dynamic(() => import("@/components/mapa-selector"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full rounded-lg border border-borde bg-fondo-sutil grid place-items-center text-sm text-texto-suave">
      <Txt>Cargando el mapa…</Txt>
    </div>
  ),
});

function Campo({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{etiqueta}</label>
      {children}
      {ayuda && <p className="text-xs text-texto-suave mt-1">{ayuda}</p>}
    </div>
  );
}

export type SalaEditable = {
  id: string;
  nombre: string;
  direccion: string | null;
  barrio: string | null;
  pais: string;
  federacion: string | null;
  zona: string | null;
  telefono: string | null;
  instagram: string | null;
  nota: string | null;
  lat: number | null;
  lng: number | null;
  activa: boolean;
};

/**
 * Sirve para proponer una sala, para editarla y para corregir la de otro.
 * `puedeEditar` cambia el botón y muestra el motivo; `esAdmin` es lo único
 * que habilita esconderla del mapa, que es moderar y no corregir.
 */
export function FormularioSala({
  inicial,
  paisInicial = "AR",
  puedeEditar = true,
  esAdmin = false,
}: {
  inicial?: SalaEditable;
  paisInicial?: PaisSalaId;
  puedeEditar?: boolean;
  esAdmin?: boolean;
}) {
  const tx = useTx();
  const editando = Boolean(inicial);
  const sugiriendo = editando && !puedeEditar;
  const [estado, accion, enviando] = useActionState(
    editando ? actualizarSala : proponerSala,
    {},
  );
  const [pais, setPais] = useState<string>(inicial?.pais ?? paisInicial);
  const [zona, setZona] = useState(inicial?.zona ?? "");
  const [punto, setPunto] = useState<Punto | null>(
    inicial?.lat != null && inicial?.lng != null
      ? { lat: inicial.lat, lng: inicial.lng }
      : null,
  );

  if (estado.ok) {
    return (
      <div className="rounded-xl border border-precio/40 bg-precio/10 p-4">
        <p className="text-precio">{tx(estado.ok)}</p>
      </div>
    );
  }

  return (
    <form action={accion} className="space-y-5">
      {inicial && <input type="hidden" name="id" value={inicial.id} />}

      <Campo etiqueta={tx("Nombre de la sala")}>
        <input
          name="nombre"
          required
          maxLength={80}
          defaultValue={inicial?.nombre ?? ""}
          className={CAMPO}
        />
      </Campo>

      <Campo etiqueta={tx("Dirección")} ayuda={tx("Calle y altura, si la sabés.")}>
        <input
          name="direccion"
          maxLength={120}
          defaultValue={inicial?.direccion ?? ""}
          className={CAMPO}
        />
      </Campo>

      {/* El país no se corrige por votos: lo cambia quien la cargó o la
          administración. */}
      {!sugiriendo ? (
        <Campo etiqueta={tx("País")}>
          <select name="pais" required value={pais} onChange={(e) => setPais(e.target.value)} className={CAMPO}>
            {LISTA_PAISES.map((p) => (
              <option key={p.id} value={p.id}>{tx(p.nombre)}</option>
            ))}
          </select>
        </Campo>
      ) : (
        pais !== "AR" && <p className="text-sm text-texto-suave">{tx("País:")} {tx(nombrePais(pais))}</p>
      )}

      {/* Las zonas son las provincias argentinas; afuera alcanza con la ciudad,
          que se guarda en el mismo lugar que el barrio. */}
      {pais !== "AR" && (
        <Campo etiqueta={tx("Ciudad")}>
          <input
            name="barrio"
            required
            maxLength={80}
            defaultValue={inicial?.pais === pais ? (inicial.barrio ?? "") : ""}
            className={CAMPO}
          />
        </Campo>
      )}

      {pais === "AR" && <Campo etiqueta={tx("Zona")}>
        <select
          name="zona"
          required
          value={zona}
          onChange={(e) => setZona(e.target.value)}
          className={CAMPO}
        >
          <option value="">{tx("Elegí una…")}</option>
          <optgroup label={tx("Buenos Aires")}>
            {ZONAS_AMBA.map(([id, z]) => (
              <option key={id} value={id}>{tx(z.label)}</option>
            ))}
          </optgroup>
          <optgroup label={tx("Resto del país")}>
            {ZONAS_PROVINCIAS.map(([id, z]) => (
              <option key={id} value={id}>{tx(z.label)}</option>
            ))}
          </optgroup>
        </select>
      </Campo>}

      {pais === "AR" && zona === "caba" && (
        <Campo etiqueta={tx("Barrio")}>
          <select name="barrio" className={CAMPO} defaultValue={inicial?.barrio ?? ""}>
            <option value="">{tx("Sin especificar")}</option>
            {ZONAS.caba.barrios.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </Campo>
      )}

      {!sugiriendo && regionalesDe(pais).length > 0 && (
        <Campo etiqueta={tx("Federación regional")} ayuda={tx("Para el ranking de federaciones. Si no sabés, dejalo así.")}>
          <select name="federacion" className={CAMPO} defaultValue={inicial?.federacion ?? ""}>
            <option value="">{tx("No sé o no está afiliada")}</option>
            {regionalesDe(pais).map((f) => (
              <option key={f.id} value={f.id}>{f.nombre}</option>
            ))}
          </select>
        </Campo>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <Campo etiqueta={tx("Teléfono")}>
          <input
            name="telefono"
            className={CAMPO}
            placeholder={tx("Opcional")}
            defaultValue={inicial?.telefono ?? ""}
          />
        </Campo>
        <Campo etiqueta={tx("Instagram")}>
          <input
            name="instagram"
            className={CAMPO}
            placeholder="@sala"
            defaultValue={inicial?.instagram ?? ""}
          />
        </Campo>
      </div>

      <Campo
        etiqueta={tx("Ubicación en el mapa")}
        ayuda={tx("Tocá dónde está. Acá el punto es exacto: es un club, no un domicilio particular.")}
      >
        <MapaSelector
          key={pais}
          valor={punto}
          alElegir={setPunto}
          difuminar={false}
          encuadre={pais !== "AR" && esPaisSala(pais) ? PAISES_SALAS[pais] : undefined}
        />
        {punto && (
          <>
            <input type="hidden" name="lat" value={punto.lat} />
            <input type="hidden" name="lng" value={punto.lng} />
          </>
        )}
      </Campo>

      {editando && esAdmin && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="activa"
            value="si"
            defaultChecked={inicial?.activa ?? true}
            className="size-4 accent-[var(--acento)]"
          />
          <span>
            {tx("Visible en el mapa")}
            <span className="text-texto-suave">
              {" "}{tx("— destildá para ocultarla sin borrarla")}
            </span>
          </span>
        </label>
      )}

      <Campo etiqueta={editando ? tx("Nota interna") : tx("Algo más que quieras contarnos")}>
        <textarea
          name="nota"
          rows={3}
          maxLength={500}
          defaultValue={inicial?.nota ?? ""}
          className={CAMPO}
        />
      </Campo>

      {sugiriendo && (
        <Campo
          etiqueta={tx("¿De dónde sacaste el dato?")}
          ayuda={tx("Opcional, pero es lo que mira el que va a avalar la corrección.")}
        >
          <input
            name="motivo"
            maxLength={200}
            placeholder={tx("Me lo dijeron en la sala")}
            className={CAMPO}
          />
        </Campo>
      )}

      {estado.error && (
        <p className="rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm text-alerta">
          {tx(estado.error)}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="w-full rounded-lg bg-acento text-acento-texto font-medium py-3 hover:opacity-90 disabled:opacity-50"
      >
        {enviando
          ? tx("Guardando…")
          : sugiriendo
            ? tx("Proponer la corrección")
            : editando
              ? tx("Guardar cambios")
              : tx("Proponer la sala")}
      </button>
    </form>
  );
}
