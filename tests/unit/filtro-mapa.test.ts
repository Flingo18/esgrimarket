import assert from "node:assert/strict";
import { test } from "node:test";

import { cuantasCon, filtrarMapa, filtroMapaDesdeURL, tallesDelMapa } from "../../src/lib/filtro-mapa.ts";

const p = (tipo: string, talle: string | null, mano: string | null, estado = "nuevo", armas = ["florete"]) => ({
  categoria: "ropa", tipo, talle, mano, estado, armas_compatibles: armas,
});
const lista = [
  p("careta", "L", "indistinto"),
  p("careta", "S", null, "usado_bueno", ["sable"]),
  p("guantes", "8", "zurdo"),
  p("guantes", "7", "diestro", "usado_excelente"),
];

test("combina producto, arma, mano, estado y talle", () => {
  assert.equal(filtrarMapa(lista, {}).length, 4);
  assert.equal(filtrarMapa(lista, { que: "ropa:careta", estado: "usado" }).length, 1);
  assert.equal(filtrarMapa(lista, { mano: "zurdo" }).length, 3);
  assert.equal(filtrarMapa(lista, { que: "ropa:guantes", talle: "8", mano: "diestro" }).length, 0);
  assert.equal(cuantasCon(lista, { arma: "florete" }, "estado", "usado"), 1);
});

test("los talles son los del producto elegido, en orden", () => {
  assert.deepEqual(tallesDelMapa(lista, { que: "ropa:careta" }), ["S", "L"]);
  assert.deepEqual(tallesDelMapa(lista, { que: "ropa" }), []);
  assert.deepEqual(tallesDelMapa(lista, { que: "ropa:careta", arma: "sable", talle: "XL" }), ["S", "XL"]);
});

test("ignora lo que no existe en la dirección", () => {
  const f = filtroMapaDesdeURL({ que: "ropa:marte", arma: "lanza", estado: "toString", talle: "8" });
  assert.deepEqual(f, { que: "ropa", arma: undefined, mano: undefined, estado: undefined, talle: undefined });
});
