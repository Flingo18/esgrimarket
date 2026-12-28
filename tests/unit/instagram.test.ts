import assert from "node:assert/strict";
import { test } from "node:test";

import { posteosNuevos, precioDe, tituloLimpio, type ParaPostear } from "../../src/lib/instagram.ts";

const AHORA = new Date("2027-01-10T12:00:00Z");
const DESDE = new Date("2027-01-01T00:00:00Z");
const pub = (id: string, otros: Partial<ParaPostear> = {}): ParaPostear => ({
  id, autor_id: "a", titulo: "Guante", categoria: "ropa", tipo: "guantes",
  armas_compatibles: ["florete"], es_electrica: null, talle: null, mano: "indistinto", marca: null,
  estado: "nuevo", moneda_base: "USD", empunadura: null, nivel_proteccion: null,
  monto: 13, zonas: ["caba"], creado_en: "2027-01-05T00:00:00Z", ...otros,
});

test("los talles de un mismo producto son un solo posteo", () => {
  const p = posteosNuevos([pub("1", { talle: "8", monto: 23 }), pub("2", { talle: "6", monto: 18 })], DESDE, AHORA);
  assert.equal(p.length, 1);
  assert.match(p[0].datos, /US\$ 18 a 23/);
  assert.match(p[0].datos, /Nuevo · Talles 6 y 8/);
  assert.match(p[0].cierre, /#florete/);
  assert.match(p[0].cierre, /esgrimarket\.com\.ar\/i\//);
});

test("un talle nuevo de algo que ya estaba no se postea", () => {
  const viejo = pub("1", { talle: "8", creado_en: "2026-10-01T00:00:00Z" });
  assert.deepEqual(posteosNuevos([viejo, pub("2", { talle: "6" })], DESDE, AHORA), []);
});

test("espera media hora antes de postear", () => {
  assert.deepEqual(posteosNuevos([pub("1", { creado_en: "2027-01-10T11:45:00Z" })], DESDE, AHORA), []);
});

test("salen en el orden en que se publicaron", () => {
  const lista = [pub("2", { titulo: "Careta", creado_en: "2027-01-06T00:00:00Z" }), pub("1")];
  assert.deepEqual(posteosNuevos(lista, DESDE, AHORA).map((p) => p.id), ["1", "2"]);
});

test("el título no lleva teléfonos ni menciones", () => {
  assert.equal(tituloLimpio("Careta 350N WhatsApp 11 5555-4444"), "Careta 350N WhatsApp");
  assert.equal(tituloLimpio("@juan careta"), "juan careta");
  assert.equal(precioDe([pub("1")]), "US$ 13");
});
