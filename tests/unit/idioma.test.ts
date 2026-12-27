import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";

import { ZONAS } from "../../src/lib/geo.ts";
import { EN } from "../../src/lib/idioma/en.ts";
import { crearTx, txEs } from "../../src/lib/idioma/idioma.ts";
import { LISTA_PAISES } from "../../src/lib/paises.ts";
import { ARMAS, CATEGORIAS, EMPUNADURAS, ESTADOS, MANOS, MONEDAS, NIVELES_PROTECCION, TIPOS_POR_CATEGORIA } from "../../src/lib/taxonomy.ts";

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

test("todo lo que se muestra tiene su inglés", () => {
  const faltan = [...textosDelCodigo()].filter(([t]) => !Object.hasOwn(EN.textos, t));
  assert.deepEqual(faltan, []);
});

test("las listas también", () => {
  const listas = [ARMAS, CATEGORIAS, EMPUNADURAS, ESTADOS, MANOS, MONEDAS, NIVELES_PROTECCION].flatMap((l) => Object.values(l));
  const tipos = Object.values(TIPOS_POR_CATEGORIA).flatMap((c) => Object.values(c).map((m) => m.label));
  // Las provincias y los países que se escriben igual no hace falta traducirlos.
  const iguales = /^(Catamarca|Chaco|Chubut|Córdoba|Corrientes|Entre Ríos|Formosa|Jujuy|La Pampa|La Rioja|Mendoza|Misiones|Neuquén|Río Negro|Salta|San Juan|San Luis|Santa Cruz|Santa Fe|Santiago del Estero|Tierra del Fuego|Tucumán|Argentina|Bolivia|Chile|Colombia|Costa Rica|Cuba|Ecuador|El Salvador|Guatemala|Honduras|Nicaragua|Paraguay|Puerto Rico|Uruguay|Venezuela)$/;
  const lugares = [...Object.values(ZONAS).map((z) => z.label), ...LISTA_PAISES.map((p) => p.nombre)].filter((n) => !iguales.test(n));
  assert.deepEqual([...listas, ...tipos, ...lugares].filter((t) => !Object.hasOwn(EN.textos, t)), []);
});

test("los datos de cada texto son los mismos en los dos idiomas", () => {
  const huecos = (t: string) => [...new Set(t.match(/\{\d\}/g) ?? [])].sort().join();
  for (const [es, en] of Object.entries(EN.textos)) assert.equal(huecos(en), huecos(es), es);
});

test("completa los datos, usa los patrones y cae al castellano", () => {
  const en = crearTx("en", EN);
  assert.equal(en("Quitar foto {0}", 2), "Remove photo 2");
  assert.equal(txEs("Quitar foto {0}", 2), "Quitar foto 2");
  assert.equal(en("El año va entre 1970 y 2026."), "The year must be between 1970 and 2026.");
  assert.equal(en("Algo que nadie tradujo"), "Algo que nadie tradujo");
});
