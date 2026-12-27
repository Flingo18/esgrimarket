import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";

import { ZONAS } from "../../src/lib/geo.ts";
import { EN } from "../../src/lib/idioma/en.ts";
import { PT } from "../../src/lib/idioma/pt.ts";
import { crearTx, txEs } from "../../src/lib/idioma/idioma.ts";
import { LISTA_PAISES } from "../../src/lib/paises.ts";
import { ARMAS, CATEGORIAS, EMPUNADURAS, ESTADOS, MANOS, MONEDAS, NIVELES_PROTECCION, TIPOS_POR_CATEGORIA } from "../../src/lib/taxonomy.ts";

const DICCIONARIOS = Object.entries({ en: EN, pt: PT });
const RAIZ = join(import.meta.dirname, "..", "..", "src");

/** Los textos fijos que pasan por `tx("…")` o `<Txt>…</Txt>`, con su archivo. */
function textosDelCodigo(): Map<string, string> {
  const claves = new Map<string, string>();
  for (const ruta of readdirSync(RAIZ, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(ruta) || ruta.includes("idioma")) continue;
    const fuente = ts.createSourceFile(ruta, readFileSync(join(RAIZ, ruta), "utf8"), ts.ScriptTarget.Latest, true);
    const literales = (n: ts.Expression): void => {
      if (ts.isStringLiteralLike(n)) claves.set(n.text, ruta);
      else if (ts.isBinaryExpression(n)) [n.left, n.right].forEach(literales);
      else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(literales);
    };
    const recorrer = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && n.expression.getText() === "tx" && n.arguments[0]) literales(n.arguments[0]);
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === "Txt") claves.set(n.children[0].getText().trim(), ruta);
      ts.forEachChild(n, recorrer);
    };
    recorrer(fuente);
  }
  return claves;
}

test("todo lo que se muestra está en los otros idiomas", () => {
  const claves = [...textosDelCodigo()];
  for (const [idioma, dic] of DICCIONARIOS) {
    assert.deepEqual(claves.filter(([t]) => !Object.hasOwn(dic.textos, t)), [], idioma);
  }
});

test("las listas también", () => {
  const listas = [ARMAS, CATEGORIAS, EMPUNADURAS, ESTADOS, MANOS, MONEDAS, NIVELES_PROTECCION].flatMap((l) => Object.values(l));
  const tipos = Object.values(TIPOS_POR_CATEGORIA).flatMap((c) => Object.values(c).map((m) => m.label));
  // Las provincias y los países que se escriben igual no hace falta traducirlos.
  const iguales = /^(Catamarca|Chaco|Chubut|Córdoba|Corrientes|Entre Ríos|Formosa|Jujuy|La Pampa|La Rioja|Mendoza|Misiones|Neuquén|Río Negro|Salta|San Juan|San Luis|Santa Cruz|Santa Fe|Santiago del Estero|Tierra del Fuego|Tucumán|Argentina|Bolivia|Chile|Colombia|Costa Rica|Cuba|Ecuador|El Salvador|Guatemala|Honduras|Nicaragua|Paraguay|Puerto Rico|Uruguay|Venezuela)$/;
  const lugares = [...Object.values(ZONAS).map((z) => z.label), ...LISTA_PAISES.map((p) => p.nombre)].filter((n) => !iguales.test(n));
  for (const [idioma, dic] of DICCIONARIOS) {
    assert.deepEqual([...listas, ...tipos, ...lugares].filter((t) => !Object.hasOwn(dic.textos, t)), [], idioma);
  }
});

test("los datos de cada texto son los mismos en todos los idiomas", () => {
  const huecos = (t: string) => [...new Set(t.match(/\{\d\}/g) ?? [])].sort().join();
  for (const [, dic] of DICCIONARIOS) {
    for (const [es, otro] of Object.entries(dic.textos)) assert.equal(huecos(otro), huecos(es), es);
  }
});

test("completa los datos, usa los patrones y cae al castellano", () => {
  const en = crearTx("en", EN);
  assert.equal(en("Quitar foto {0}", 2), "Remove photo 2");
  assert.equal(crearTx("pt", PT)("Quitar foto {0}", 2), "Remover foto 2");
  assert.equal(txEs("Quitar foto {0}", 2), "Quitar foto 2");
  assert.equal(en("El año va entre 1970 y 2026."), "The year must be between 1970 and 2026.");
  assert.equal(en("Algo que nadie tradujo"), "Algo que nadie tradujo");
});
