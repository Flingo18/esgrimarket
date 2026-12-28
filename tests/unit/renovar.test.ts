import assert from "node:assert/strict";
import { test } from "node:test";

import { hayQueRenovar } from "../../src/lib/renovar.ts";

const AHORA = Date.parse("2026-12-28T12:00:00Z");
const hace = (dias: number) => new Date(AHORA - dias * 86_400_000).toISOString();
const base = { situacion: "activa", es_oficial: false, creado_en: hace(60), renovada_en: null };

test("a los 45 días se pide renovar, y renovar lo calla por otros 45", () => {
  assert.equal(hayQueRenovar(base, AHORA), true);
  assert.equal(hayQueRenovar({ ...base, creado_en: hace(44) }, AHORA), false);
  assert.equal(hayQueRenovar({ ...base, renovada_en: hace(1) }, AHORA), false);
  assert.equal(hayQueRenovar({ ...base, creado_en: hace(200), renovada_en: hace(46) }, AHORA), true);
});

test("no se pide por lo vendido ni por el stock oficial", () => {
  assert.equal(hayQueRenovar({ ...base, situacion: "vendida" }, AHORA), false);
  assert.equal(hayQueRenovar({ ...base, es_oficial: true }, AHORA), false);
});
