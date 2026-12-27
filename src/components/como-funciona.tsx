import { traductor } from "@/lib/idioma/servidor";
import Link from "next/link";

/**
 * Quién carga el contenido.
 *
 * Existe por un motivo concreto: a quien administra el sitio le escriben para
 * pedirle que agregue salas y torneos, como si fuera él el que los carga. No
 * lo es. El que ve que falta algo es el que lo agrega, y la administración
 * sólo aprueba.
 *
 * En el mapa va arriba. En la portada va abajo, donde primero está lo que la
 * gente vino a buscar, y arriba queda un enlace que baja hasta acá.
 */
export async function ComoFunciona({ compacto = false }: { compacto?: boolean }) {
  const tx = await traductor();
  if (compacto) {
    return (
      <p className="text-sm text-texto-suave">
        {tx("Esto lo carga la comunidad, no la administración. Si ves que falta algo, agregalo vos: se publica cuando lo aprueban.")}{" "}
        <Link href="/como-funciona" className="text-enlace underline">
          {tx("Cómo funciona")}
        </Link>
      </p>
    );
  }

  return (
    <section className="rounded-xl border border-acento/40 bg-acento-suave p-4">
      <h2 className="font-semibold">{tx("Esto lo mantiene la comunidad")}</h2>
      <p className="mt-1.5 max-w-[70ch]">
        {tx("Las salas, los torneos y las fechas los carga la gente que entrena, no la administración del sitio. Si ves que falta tu sala o un torneo,")}{" "}
        <strong>{tx("agregalo vos")}</strong> {tx("— no hace falta pedirle permiso a nadie. La administración sólo aprueba lo que se propone; no carga contenido.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/salas/proponer"
          className="rounded-lg bg-acento text-acento-texto font-medium px-4 min-h-11 flex items-center hover:opacity-90"
        >
          {tx("Agregar una sala")}
        </Link>
        <Link
          href="/torneos/proponer"
          className="rounded-lg bg-acento text-acento-texto font-medium px-4 min-h-11 flex items-center hover:opacity-90"
        >
          {tx("Agregar un torneo")}
        </Link>
        <Link
          href="/como-funciona"
          className="rounded-lg border border-acento px-4 min-h-11 flex items-center text-acento hover:bg-acento/10"
        >
          {tx("Cómo funciona")}
        </Link>
      </div>
    </section>
  );
}
