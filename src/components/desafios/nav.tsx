"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useTextos, useTx } from "@/components/idioma";

const SECCIONES = [
  { href: "/desafios", clave: "inicio" },
  { href: "/desafios/rivales", clave: "rivales" },
  { href: "/desafios/ranking", clave: "ranking" },
  { href: "/desafios/perfil", clave: "perfil" },
] as const;

export function NavDesafios() {
  const tx = useTx();
  const t = useTextos();
  const actual = usePathname();
  return (
    <nav aria-label={tx("Desafíos")} className="mx-auto flex max-w-4xl gap-2 overflow-x-auto px-4 pt-4">
      {SECCIONES.map(({ href, clave }) => {
        const activa = actual === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-full px-4 font-bold ${
              activa ? "bg-white text-tinta" : "bg-album-hondo text-white hover:underline"
            }`}
          >
            {t.desafios.nav[clave]}
          </Link>
        );
      })}
    </nav>
  );
}
