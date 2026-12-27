import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import type { Textos } from "@/lib/desafios/textos";
import { TEXTOS_POR_IDIOMA } from "@/lib/desafios/textos-por-idioma";

import { DICCIONARIOS } from "./diccionarios";
import { COOKIE_IDIOMA, crearTx, esIdioma, type Idioma, type Tx } from "./idioma";

export const idiomaActual = cache(async (): Promise<Idioma> => {
  const v = (await cookies()).get(COOKIE_IDIOMA)?.value;
  return esIdioma(v) ? v : "es";
});

export const traductor = cache(async (): Promise<Tx> => {
  const idioma = await idiomaActual();
  return crearTx(idioma, DICCIONARIOS[idioma]);
});

/** Los textos de los desafíos en el idioma elegido. */
export const textosActuales = async (): Promise<Textos> => TEXTOS_POR_IDIOMA[await idiomaActual()];
