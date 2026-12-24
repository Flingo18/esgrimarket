import assert from "node:assert/strict";
import { test } from "node:test";
import { tituloBase } from "../../src/lib/agrupar.ts";
import { normalizarMonto, tituloAutomatico } from "../../src/lib/publicar.ts";

const base = { categoria: "ropa", tipo: "careta", armas: ["florete"], talle: "", mano: "", marca: "" };

test("arma el título con lo que se eligió", () => {
  assert.equal(tituloAutomatico({ ...base, talle: "M", marca: "Allstar" }), "Careta de florete — Allstar — talle M");
  assert.equal(tituloAutomatico({ ...base, armas: ["florete", "espada", "sable"] }), "Careta");
  assert.equal(
    tituloAutomatico({ ...base, categoria: "armas", tipo: "completa", armas: ["sable"], talle: "5", mano: "zurdo" }),
    "Sable — talle 5 — zurdo",
  );
  assert.equal(tituloAutomatico({ ...base, tipo: "manchette", armas: ["sable"], mano: "indistinto" }), "Manguito eléctrico");
  assert.equal(tituloAutomatico({ ...base, categoria: "accesorios", tipo: "otro" }), "");
  assert.equal(tituloAutomatico({ ...base, tipo: "" }), "");
});

test("el título automático se puede agrupar por talle", () => {
  const t = (talle: string) => tituloBase(tituloAutomatico({ ...base, tipo: "chaqueta", talle, mano: "zurdo" }));
  assert.equal(t("42"), t("44"));
});

test("entiende el precio como lo escribe la gente", () => {
  const casos: [string, string][] = [
    ["150.000", "150000"], ["$ 1.250.000", "1250000"], ["150000", "150000"], ["79", "79"],
    ["79,50", "79.5"], ["79.5", "79.5"], ["1.250,50", "1250.5"], ["1,250.50", "1250.5"],
    ["", ""], ["0", ""], ["a convenir", ""], ["1.2.3", ""],
  ];
  for (const [entra, sale] of casos) assert.equal(normalizarMonto(entra), sale, entra);
});
