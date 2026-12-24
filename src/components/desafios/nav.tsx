"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { TEXTOS } from "@/lib/desafios/textos";

const SECCIONES = [
  { href: "/desafios", clave: "inicio" },
  { href: "/desafios/rivales", clave: "rivales" },
  { href: "/desafios/ranking", clave: "ranking" },
  { href: "/desafios/perfil", clave: "perfil" },
] as const;

export function NavDesafios() {
  const actual = usePathname();
  return (
    <nav aria-label="Desafíos" className="mx-auto flex max-w-3xl gap-1 overflow-x-auto border-b border-borde px-4 pt-3">
      {SECCIONES.map(({ href, clave }) => {
        const activa = actual === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm ${
              activa ? "border-acento font-medium text-texto" : "border-transparent text-texto-suave hover:text-texto"
            }`}
          >
            {TEXTOS.desafios.nav[clave]}
          </Link>
        );
      })}
    </nav>
  );
}
