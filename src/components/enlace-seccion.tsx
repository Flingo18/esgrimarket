"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Un enlace del encabezado que se marca cuando estás en esa sección.
 *
 * Vive aparte del encabezado porque saber en qué página está el navegador
 * sólo se puede del lado del cliente, y el encabezado consulta la sesión en
 * el servidor. Separarlos deja que cada parte haga lo suyo.
 *
 * Marcado por color, grosor y una línea abajo: el color solo no alcanza para
 * quien no lo distingue, y `aria-current` se lo dice a los lectores de
 * pantalla, que no ven ninguna de las tres cosas.
 */
export function EnlaceSeccion({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ruta = usePathname();

  // "/" es el inicio y nada más. Con `startsWith` sería prefijo de todo y
  // quedaría siempre encendido.
  const activa = href === "/" ? ruta === "/" : ruta.startsWith(href);

  return (
    <Link
      href={href}
      aria-current={activa ? "page" : undefined}
      className={
        // `self-stretch` lo estira a la altura del encabezado para que la
        // línea de abajo caiga justo sobre su borde, y `-mb-px` la monta
        // encima en lugar de dejar dos líneas pegadas.
        `text-sm self-stretch flex items-center border-b-2 -mb-px ${
          activa
            ? "border-acento text-texto font-medium"
            : "border-transparent text-texto-suave hover:text-texto"
        } ` + className
      }
    >
      {children}
    </Link>
  );
}
