"use client";

import { useTx } from "@/components/idioma";
import { type ReactNode, useActionState } from "react";
import type { Resultado } from "@/lib/desafios/resultado";

/**
 * Formulario que llama a una server action y muestra su error o su éxito.
 * `children` recibe los errores por campo para marcar cada input.
 */
export function FormAccion({
  accion,
  children,
  className = "flex flex-col gap-4",
  confirmar,
}: {
  accion: (prev: Resultado, form: FormData) => Promise<Resultado>;
  children: ReactNode | ((ctx: { campos: Record<string, string>; pendiente: boolean }) => ReactNode);
  className?: string;
  /** Si viene, pregunta antes de enviar (acciones que borran). */
  confirmar?: string;
}) {
  const tx = useTx();
  const [estado, despachar, pendiente] = useActionState(accion, null);
  const campos = estado && !estado.ok ? (estado.campos ?? {}) : {};
  return (
    <form
      action={despachar}
      className={className}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      {typeof children === "function" ? children({ campos, pendiente }) : children}
      {estado && !estado.ok && estado.mensaje && (
        <p role="alert" className="text-sm text-alerta">
          {tx(estado.mensaje)}
        </p>
      )}
      {estado?.ok && estado.mensaje && (
        <p role="status" className="text-sm text-precio">
          {tx(estado.mensaje)}
        </p>
      )}
    </form>
  );
}
