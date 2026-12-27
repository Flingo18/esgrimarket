import type { Idioma } from "@/lib/idioma/idioma";

import { type Textos, TEXTOS } from "./textos";
import { TEXTOS_EN } from "./textos-en";
import { TEXTOS_PT } from "./textos-pt";

export const TEXTOS_POR_IDIOMA: Record<Idioma, Textos> = { es: TEXTOS, en: TEXTOS_EN, pt: TEXTOS_PT };
