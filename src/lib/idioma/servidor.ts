import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { type Textos, TEXTOS } from "@/lib/desafios/textos";
import { TEXTOS_EN } from "@/lib/desafios/textos-en";

import { EN } from "./en";
import { COOKIE_IDIOMA, crearTx, esIdioma, type Idioma, type Tx } from "./idioma";

export const idiomaActual = cache(async (): Promise<Idioma> => {
  const v = (await cookies()).get(COOKIE_IDIOMA)?.value;
  return esIdioma(v) ? v : "es";
});

export const traductor = cache(async (): Promise<Tx> => {
  const idioma = await idiomaActual();
  return crearTx(idioma, idioma === "en" ? EN : null);
});

/** Los textos de los desafíos en el idioma elegido. */
export const textosActuales = async (): Promise<Textos> => ((await idiomaActual()) === "en" ? TEXTOS_EN : TEXTOS);
