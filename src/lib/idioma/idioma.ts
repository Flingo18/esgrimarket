/**
 * El sitio en castellano, inglés y portugués.
 *
 * El castellano es el original y vive en el código: `tx("Publicar")`. Para los
 * otros idiomas, ese mismo texto se busca en `en.ts` y `pt.ts`. Lo que falta en el diccionario
 * se ve en castellano, que es mejor que ver una clave rota; el test
 * `tests/unit/idioma.test.ts` avisa cuando falta algo.
 *
 * Lo que escribe la gente (publicaciones, torneos, salas) no se traduce.
 */
export const IDIOMAS = ["es", "en", "pt"] as const;
export type Idioma = (typeof IDIOMAS)[number];

/** La cookie que recuerda la elección. */
export const COOKIE_IDIOMA = "idioma";

export const esIdioma = (v: unknown): v is Idioma => (IDIOMAS as readonly unknown[]).includes(v);

const REGION = { es: "es-AR", en: "en-GB", pt: "pt-BR" } as const;

/** Aparte del diccionario: "Largo" también es una de las medidas del cable. */
export const LARGO_DE_CABLE: Record<Idioma, string> = { es: "Largo", en: "Length", pt: "Comprimento" };

/** Textos fijos por clave, y los que llevan datos adentro como `[patrón, reemplazo]`. */
export type Diccionario = { textos: Record<string, string>; patrones: [string, string][] };

/** Traduce. Los `{0}`, `{1}` se completan con los valores que siguen. */
export type Tx = ((texto: string, ...valores: unknown[]) => string) & {
  idioma: Idioma;
  /** Para `Intl` y `toLocaleDateString`. */
  region: (typeof REGION)[Idioma];
};

export function crearTx(idioma: Idioma, dic: Diccionario | null): Tx {
  const buscar = (texto: string): string => {
    if (!dic) return texto;
    if (Object.hasOwn(dic.textos, texto)) return dic.textos[texto];
    for (const [patron, en] of dic.patrones) {
      const r = new RegExp(`^${patron}$`);
      if (r.test(texto)) return texto.replace(r, en);
    }
    return texto;
  };
  const tx = (texto: string, ...valores: unknown[]) =>
    valores.length === 0
      ? buscar(texto)
      : buscar(texto).replace(/\{(\d)\}/g, (_, i) => String(valores[Number(i)] ?? ""));
  return Object.assign(tx, { idioma, region: REGION[idioma] });
}

/** Castellano, para lo que no sale de una página: mails, SKU, pruebas. */
export const txEs = crearTx("es", null);
