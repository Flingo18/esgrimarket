import { strict as assert } from "node:assert";
import { test } from "node:test";
import { CENTRO_MAPA } from "../../src/lib/geo.ts";
import { LISTA_PAISES, PAISES_SALAS, paisDelMapa } from "../../src/lib/paises.ts";

test("el mapa abre en lo elegido, si no en el país de la conexión", () => {
  assert.equal(paisDelMapa(undefined, "UY"), "UY");
  assert.equal(paisDelMapa(undefined, "AR"), "AR");
  assert.equal(paisDelMapa("CL", "UY"), "CL");
  assert.equal(paisDelMapa("todos", "UY"), "todos");
  // De afuera de Latinoamérica, todas; sin dato, Argentina.
  assert.equal(paisDelMapa(undefined, "ES"), "todos");
  assert.equal(paisDelMapa(undefined, null), "AR");
  // Un valor inventado en el enlace no rompe nada.
  assert.equal(paisDelMapa("toString", "UY"), "UY");
  assert.equal(paisDelMapa(["CL", "UY"], null), "AR");
});

test("Argentina va primero y centrada en la sala de referencia", () => {
  assert.equal(LISTA_PAISES[0].id, "AR");
  assert.deepEqual(PAISES_SALAS.AR.centro, CENTRO_MAPA);
  assert.equal(LISTA_PAISES.length, 20);
});
