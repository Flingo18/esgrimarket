import assert from "node:assert/strict";
import { test } from "node:test";
import { buscarSalas, salaBuscable, salasDe } from "../../src/lib/desafios/buscar-salas.ts";

const s = (nombre: string, direccion: string | null = null, barrio: string | null = null, zona: string | null = null) =>
  salaBuscable({ id: nombre, nombre, direccion, barrio, zona, pais: "AR", provincia: zona === "CABA" ? "caba" : "tucuman" });
const salas = [
  s("Academia de Esgrima", "Tinogasta 4475, Villa Devoto", "Villa Devoto", "CABA"),
  s("Club Universitario de Buenos Aires", "Viamonte 1560", "San Nicolás", "CABA"),
  s("Esgrima Tucumán", "Córdoba 1180"),
  s("Gimnasia y Esgrima de Villa Devoto (GEVD)", "Mercedes 4820", "Villa Devoto", "CABA"),
  s("YMCA", null, null, "CABA"),
];
const nombres = (q: string) => buscarSalas(salas, q).map((x) => x.nombre);

test("busca sin acentos, en cualquier orden y por sigla", () => {
  assert.deepEqual(nombres("TUCUMAN"), ["Esgrima Tucumán"]);
  assert.deepEqual(nombres("devoto gimnasia"), ["Gimnasia y Esgrima de Villa Devoto (GEVD)"]);
  assert.deepEqual(nombres("cuba"), ["Club Universitario de Buenos Aires"]);
});

test("busca por barrio y dirección, con el nombre primero", () => {
  assert.deepEqual(nombres("villa devoto"), ["Gimnasia y Esgrima de Villa Devoto (GEVD)", "Academia de Esgrima"]);
  assert.deepEqual(nombres("viamonte"), ["Club Universitario de Buenos Aires"]);
});

test("vacío trae todas y lo que no existe no trae nada", () => {
  assert.equal(nombres("  ").length, salas.length);
  assert.deepEqual(nombres("Brasil Century"), []);
});

test("no repite el barrio y sin dirección muestra la zona", () => {
  assert.equal(salas[0].lugar, "Tinogasta 4475, Villa Devoto");
  assert.equal(salas[4].lugar, "CABA");
});

test("filtra por país y provincia", () => {
  const todas = [...salas, salaBuscable({ id: "u", nombre: "Sala de Montevideo", direccion: null, barrio: "Montevideo", zona: "Uruguay", pais: "UY", provincia: null })];
  const en = (pais: string, provincia = "") => salasDe(todas, pais, provincia).map((x) => x.nombre);
  assert.equal(en("AR").length, salas.length);
  assert.deepEqual(en("AR", "tucuman"), ["Esgrima Tucumán"]);
  assert.deepEqual(en("AR", "mendoza"), []);
  assert.deepEqual(en("UY"), ["Sala de Montevideo"]);
});
