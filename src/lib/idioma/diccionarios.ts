import { EN } from "./en";
import type { Diccionario, Idioma } from "./idioma";
import { PT } from "./pt";

/** Solo para el servidor: al navegador le llega el del idioma elegido y nada más. */
export const DICCIONARIOS: Record<Idioma, Diccionario | null> = { es: null, en: EN, pt: PT };
