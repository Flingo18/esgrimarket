/** Piezas de las pantallas de desafíos, con los colores de Esgrimarket. Sin estado. */
import type { ComponentProps, ReactNode } from "react";

const CONTROL =
  "w-full min-w-0 rounded-lg border border-borde bg-fondo-elevado px-3 py-2.5 outline-none focus:border-acento aria-[invalid=true]:border-alerta";

type VarianteBoton = "primario" | "secundario" | "peligro" | "link";

/** Clases del botón, para los enlaces que se ven como botón. */
export function estiloBoton(variante: VarianteBoton = "primario") {
  if (variante === "link") return "text-sm text-acento underline";
  const color = {
    primario: "bg-acento text-acento-texto hover:opacity-90",
    secundario: "border border-borde hover:border-acento",
    peligro: "border border-borde text-alerta hover:border-alerta",
  }[variante];
  return `rounded-lg px-4 py-2 text-sm font-medium ${color}`;
}

export function Boton({ variante = "primario", className = "", ...props }: ComponentProps<"button"> & { variante?: VarianteBoton }) {
  return <button {...props} className={`${estiloBoton(variante)} disabled:opacity-50 ${className}`} />;
}

/** Un enlace que cambia la lista. */
export function estiloFiltro(activo: boolean) {
  return `rounded-lg border px-3 py-1.5 text-sm ${
    activo ? "border-acento bg-acento text-acento-texto" : "border-borde hover:border-acento"
  }`;
}

type BaseCampo = { etiqueta: string; error?: string; ayuda?: string };

function Envoltorio({ etiqueta, error, ayuda, children }: BaseCampo & { children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium">{etiqueta}</span>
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
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" {...props} className="mt-0.5 size-4 shrink-0 accent-acento" />
      <span>{etiqueta}</span>
    </label>
  );
}

export function Tarjeta({ titulo, acciones, children }: { titulo?: string; acciones?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-borde bg-fondo-elevado p-4">
      {(titulo || acciones) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="font-semibold">{titulo}</h2>}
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
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${TONOS[tono]}`}>{children}</span>;
}

export function Aviso({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-acento/40 bg-acento-suave px-3 py-2 text-sm">{children}</div>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-4 text-sm text-texto-suave">{children}</p>;
}

/** "2026-11-19" → "19/11/2026", sin pasar por zonas horarias. */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
