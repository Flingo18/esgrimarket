/** Piezas de las pantallas de desafíos, con los colores de Esgrimarket. Sin estado. */
import type { ComponentProps, ReactNode } from "react";

const CONTROL =
  "papel min-h-12 w-full min-w-0 rounded-xl border border-borde px-3.5 text-base aria-[invalid=true]:border-alerta";

type VarianteBoton = "primario" | "secundario" | "peligro" | "link";

/** Clases del botón, para los enlaces que se ven como botón. */
export function estiloBoton(variante: VarianteBoton = "primario") {
  if (variante === "link") return "inline-flex min-h-11 items-center font-bold text-enlace underline decoration-2 underline-offset-4";
  const color = {
    primario: "bg-acento text-acento-texto font-extrabold hover:opacity-90",
    secundario: "border-2 border-borde font-bold hover:border-acento",
    peligro: "border-2 border-borde font-bold text-alerta hover:border-alerta",
  }[variante];
  return `inline-flex min-h-11 items-center justify-center rounded-full px-5 ${color}`;
}

export function Boton({ variante = "primario", className = "", ...props }: ComponentProps<"button"> & { variante?: VarianteBoton }) {
  return <button {...props} className={`${estiloBoton(variante)} disabled:opacity-50 ${className}`} />;
}

/** Un enlace que cambia la lista. */
export function estiloFiltro(activo: boolean) {
  return `inline-flex min-h-11 items-center rounded-full px-3.5 font-bold ${
    activo ? "bg-amarillo text-tinta" : "bg-album-hondo text-white hover:bg-white hover:text-tinta"
  }`;
}

type BaseCampo = { etiqueta: string; error?: string; ayuda?: string };

function Envoltorio({ etiqueta, error, ayuda, children }: BaseCampo & { children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="font-bold">{etiqueta}</span>
      {children}
      {ayuda && !error && <span className="text-xs text-texto-suave">{ayuda}</span>}
      {error && <span className="text-xs text-alerta">{error}</span>}
    </label>
  );
}

export function Campo({ etiqueta, error, ayuda, ...props }: BaseCampo & ComponentProps<"input">) {
  return (
    <Envoltorio etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <input {...props} className={CONTROL} aria-invalid={error ? true : undefined} />
    </Envoltorio>
  );
}

export function Selector({
  etiqueta,
  error,
  ayuda,
  opciones,
  ...props
}: BaseCampo & ComponentProps<"select"> & { opciones: { valor: string; texto: string }[] }) {
  return (
    <Envoltorio etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <select {...props} className={CONTROL} aria-invalid={error ? true : undefined}>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </Envoltorio>
  );
}

export function Casilla({ etiqueta, ...props }: { etiqueta: string } & ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-2.5">
      <input type="checkbox" {...props} className="size-5 shrink-0 accent-acento" />
      <span>{etiqueta}</span>
    </label>
  );
}

export function Tarjeta({ titulo, acciones, children }: { titulo?: string; acciones?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl p-4 sm:p-5 papel">
      {(titulo || acciones) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="text-xl font-extrabold leading-tight">{titulo}</h2>}
          {acciones}
        </div>
      )}
      {children}
    </section>
  );
}

const TONOS = {
  gris: "bg-fondo-sutil text-texto-suave",
  verde: "bg-precio/10 text-precio",
  rojo: "bg-alerta/10 text-alerta",
  azul: "bg-acento-suave text-texto",
};
export type Tono = keyof typeof TONOS;

export function Chapa({ tono = "gris", children }: { tono?: Tono; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${TONOS[tono]}`}>{children}</span>;
}

export function Aviso({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-acento-suave px-4 py-3">{children}</div>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-4 text-texto-suave">{children}</p>;
}

/** "2026-11-19" → "19/11/2026", sin pasar por zonas horarias. */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
