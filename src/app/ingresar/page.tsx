import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";

import { FormularioIngreso } from "./formulario";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return { title: tx("Ingresar") };
}

const ERRORES: Record<string, string> = {
  link_invalido: "Ese link no es válido. Pedí uno nuevo.",
  // Pasa más seguido de lo que parece: algunos servidores de correo visitan
  // los links del mail para escanearlos y los queman antes que la persona.
  link_vencido: "Ese link ya venció o se usó. Pedí uno nuevo.",
};

export default async function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  const tx = await traductor();
  const { error, next } = await searchParams;
  const mensaje = typeof error === "string" ? ERRORES[error] : undefined;
  // A dónde seguir después de entrar. Lo manda quien redirigió hasta acá, por
  // ejemplo el listado de publicaciones cuando se llega desde un mail. Se
  // revalida en el servidor antes de usarlo, en `validarCodigo`.
  const destino = typeof next === "string" ? next : undefined;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">{tx("Ingresá a tu cuenta")}</h1>
      <p className="mt-2 text-texto-suave">
        {destino?.startsWith("/publicar")
          ? tx("Para vender necesitás una cuenta. Publicar es gratis: entrás con un código que te mandamos por mail y seguís con tu publicación.")
          : tx("Te mandamos un código por mail. No hace falta contraseña.")}
      </p>

      {mensaje && (
        <p className="mt-6 rounded-lg border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm text-alerta">
          {tx(mensaje)}
        </p>
      )}

      <div className="mt-8">
        <FormularioIngreso next={destino} />
      </div>
    </div>
  );
}
