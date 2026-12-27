import { traductor } from "@/lib/idioma/servidor";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NavDesafios } from "@/components/desafios/nav";
import { usuarioActual } from "@/lib/desafios/datos";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await traductor();
  return { title: tx("Desafíos") };
}

export default async function LayoutDesafios({ children }: { children: ReactNode }) {
  // Clarity graba la pantalla: acá hay nombres de menores, fechas de nacimiento
  // y teléfonos, así que se le pide que tape todo.
  return (
    <div data-clarity-mask="true" className="hasta-el-pie sobre-album tablero min-h-[70svh] pb-14">
      {(await usuarioActual()) && <NavDesafios />}
      {children}
    </div>
  );
}
