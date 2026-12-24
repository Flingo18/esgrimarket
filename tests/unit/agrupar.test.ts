import assert from "node:assert/strict";
import { test } from "node:test";
import {
  agrupar, EQUIPO_BASICO, esLaBuscada, piezaDesdeURL, piezasQueFaltan, primeroLoBasico, tallesDe, tituloBase,
} from "../../src/lib/agrupar.ts";

const p = (id: string, titulo: string, extra = {}) => ({
  id, titulo, autor_id: "a", categoria: "ropa", tipo: "careta",
  armas_compatibles: ["florete"], es_electrica: null as boolean | null,
  talle: null as string | null, mano: "indistinto" as string | null,
  marca: "China", estado: "nuevo", moneda_base: "USD",
  empunadura: null as string | null, nivel_proteccion: null as string | null, ...extra,
});

test("saca talle y mano del título sólo cuando son un tramo aparte", () => {
  assert.equal(tituloBase("Careta de Florete — China — talle M"), "Careta de Florete — China");
  assert.equal(tituloBase("Florete — Chino — talle 5 — zurdo"), "Florete — Chino");
  assert.equal(tituloBase("Chaqueta talle 42, poco uso"), "Chaqueta talle 42, poco uso");
});

test("junta talles y los ordena, aunque uno esté cargado como Xs", () => {
  const g = agrupar([
    p("m", "Careta — China — talle M", { talle: "M", es_electrica: false }),
    p("l", "Careta — China — talle L", { talle: "L" }),
    p("xs", "Careta — China — talle Xs", { talle: "Xs" }),
  ]);
  assert.equal(g.length, 1);
  assert.deepEqual(tallesDe(g[0]), ["XS", "M", "L"]);
});

test("no junta lo de dos personas, ni nuevo con usado, ni dólares con pesos", () => {
  const talles = ["XS", "S", "M", "L", "XL", "40", "42"];
  const cambios = [
    {}, { autor_id: "b" }, { estado: "usado_bueno" }, { moneda_base: "ARS" },
    { es_electrica: true }, { empunadura: "pistola" }, { nivel_proteccion: "n800" },
  ];
  // Talles distintos a propósito: lo único que los separa es cada cambio.
  const lista = cambios.map((c, i) => p(`${i}`, "Careta", { talle: talles[i], ...c }));
  assert.equal(agrupar(lista).length, cambios.length);
});

test("dos cosas con el mismo talle y mano quedan separadas", () => {
  const g = agrupar([
    p("1", "Careta", { talle: "M" }), p("2", "Careta", { talle: "m", mano: null }),
    p("3", "Careta", { talle: "L" }), p("4", "Careta", { talle: "S" }),
  ]);
  assert.deepEqual(g.map((x) => x.map((y) => y.id)), [["1"], ["2"], ["4", "3"]]);
});

test("reconoce la pieza buscada aunque venga en plural o sin tilde", () => {
  const que = (t: string) => EQUIPO_BASICO.filter((x) => esLaBuscada(x, t)).map((x) => x.tipo);
  assert.deepEqual(que("Guantes"), ["guantes"]);
  assert.deepEqual(que("pantalones talle 40"), ["pantalon"]);
  assert.deepEqual(que("carretel"), []);
});

test("lo básico va primero y lo que falta se avisa", () => {
  const lista = [{ tipo: "repuestos" }, { tipo: "completa" }, { tipo: "careta" }];
  assert.deepEqual(primeroLoBasico(lista).map((x) => x.tipo), ["careta", "completa", "repuestos"]);
  assert.deepEqual(piezasQueFaltan(lista).map((x) => x.tipo), ["guantes", "chaqueta", "pantalon"]);
  assert.deepEqual(piezasQueFaltan(lista, "electronica"), []);
});

test("la URL de publicar sólo acepta lo que existe", () => {
  assert.deepEqual(piezaDesdeURL("ropa", "guantes"), { categoria: "ropa", tipo: "guantes" });
  assert.equal(piezaDesdeURL("ropa", "constructor"), null);
  assert.equal(piezaDesdeURL("armas", "guantes"), null);
  assert.equal(piezaDesdeURL(undefined, "guantes"), null);
});
