import assert from "node:assert/strict";
import { test } from "node:test";

import {
  coincide, escrituras, etiquetaLugar, leerZonas, type Lugar, lugarDesdeURL, lugarPorDefecto, opcionesDeLugar,
} from "../../src/lib/ubicacion.ts";

const palermo: Lugar = { pais: "AR", zonas: ["gba_norte", "caba"], barrio: "Palermo" };
const villaMaria: Lugar = { pais: "AR", zonas: ["cordoba"], barrio: "Villa María" };
const campinas: Lugar = { pais: "BR", zonas: ["São Paulo"], barrio: "Campinas" };
const campinas2: Lugar = { pais: "BR", zonas: ["sao paulo"], barrio: "campinas" };
const todos = [palermo, villaMaria, campinas, campinas2];

test("filtra por país, provincia y ciudad, sin mirar acentos", () => {
  assert.equal(todos.filter((l) => coincide(l, { pais: "BR" })).length, 2);
  assert.equal(todos.filter((l) => coincide(l, { pais: "BR", provincia: "Sao Paulo", ciudad: "Campinas" })).length, 2);
  assert.deepEqual(escrituras(todos, { pais: "BR", provincia: "são paulo" }).zonas, ["São Paulo", "sao paulo"]);
  assert.equal(coincide(palermo, { pais: "AR", provincia: "gba_norte" }), true);
  assert.equal(coincide(palermo, { pais: "AR", provincia: "gba_norte", ciudad: "Palermo" }), false);
});

test("ofrece sólo lugares con algo publicado", () => {
  const o = opcionesDeLugar(todos, { pais: "BR", provincia: "São Paulo" });
  assert.deepEqual(o.paises, [{ id: "AR", cuantas: 2 }, { id: "BR", cuantas: 2 }]);
  assert.deepEqual(o.provincias, [{ id: "São Paulo", cuantas: 2 }]);
  assert.deepEqual(o.ciudades, [{ id: "Campinas", cuantas: 2 }]);
  assert.deepEqual(opcionesDeLugar(todos, { pais: "AR", provincia: "gba_norte" }).ciudades, []);
});

test("abre en la provincia, si no en el país, y si no en todo", () => {
  assert.deepEqual(lugarPorDefecto(todos, { pais: "AR", provincia: "cordoba" }).filtro, { pais: "AR", provincia: "cordoba" });
  assert.deepEqual(lugarPorDefecto(todos, { pais: "AR", provincia: "salta" }).filtro, { pais: "AR" });
  assert.deepEqual(lugarPorDefecto(todos, { pais: "UY" }), { filtro: {}, sinNadaEn: "UY" });
  assert.deepEqual(lugarPorDefecto(todos, { pais: "US" }), { filtro: {} });
  assert.deepEqual(lugarPorDefecto(todos, { pais: null }), { filtro: {} });
});

test("lee la dirección, incluidos los enlaces viejos con zona", () => {
  const de = (q: string) => lugarDesdeURL((k) => new URLSearchParams(q).get(k) ?? undefined);
  assert.equal(de(""), null);
  assert.deepEqual(de("pais=todos"), {});
  assert.deepEqual(de("zona=caba"), { pais: "AR", provincia: "caba" });
  assert.equal(de("pais=BR&provincia=caba&ciudad=Palermo")?.provincia, undefined);
  assert.equal(de("pais=AR&provincia=São Paulo")?.provincia, undefined);
});

test("lo elegido sigue en la lista aunque ya no tenga nada", () => {
  assert.deepEqual(opcionesDeLugar([palermo], { pais: "UY" }).paises.at(-1), { id: "UY", cuantas: 0 });
  assert.deepEqual(opcionesDeLugar(todos, { pais: "BR", provincia: "SAO PAULO" }).provincias, [{ id: "SAO PAULO", cuantas: 2 }]);
});

test("nombra el lugar y limpia lo escrito", () => {
  assert.equal(etiquetaLugar(villaMaria), "Villa María, Córdoba");
  assert.equal(etiquetaLugar(campinas), "Campinas, São Paulo, Brasil");
  assert.deepEqual(leerZonas(["caba", "marte"], "AR"), ["caba"]);
  assert.deepEqual(leerZonas(['Sao "P", {x}'], "BR"), ["Sao P x"]);
});
