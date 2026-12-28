import assert from "node:assert/strict";
import { test } from "node:test";

import { posteosPendientes, precioDe, productoDelPosteo, tituloLimpio, type ParaPostear } from "../../src/lib/instagram.ts";

const AHORA = new Date("2027-01-10T12:00:00Z");
const pub = (id: string, otros: Partial<ParaPostear> = {}): ParaPostear => ({
  id, autor_id: "a", titulo: "Guante", categoria: "ropa", tipo: "guantes",
  armas_compatibles: ["florete"], es_electrica: null, talle: null, mano: "indistinto", marca: null,
  estado: "nuevo", moneda_base: "USD", empunadura: null, nivel_proteccion: null,
  monto: 13, zonas: ["caba"], creado_en: "2027-01-05T00:00:00Z", instagram_en: null, en_instagram: true, ...otros,
});

test("los talles de un mismo producto son un solo posteo", () => {
  const p = posteosPendientes([pub("1", { talle: "8", monto: 23 }), pub("2", { talle: "6", monto: 18 })], AHORA);
  assert.equal(p.length, 1);
  assert.deepEqual([...p[0].ids].sort(), ["1", "2"]);
  assert.match(p[0].datos, /US\$ 18 a 23/);
  assert.match(p[0].datos, /Nuevo · Talles 6 y 8/);
  assert.match(p[0].cierre, /#florete/);
  assert.match(p[0].cierre, /esgrimarket\.com\.ar\/i\//);
});

test("un talle nuevo de algo que ya salió no se postea", () => {
  const viejo = pub("1", { talle: "8", creado_en: "2026-10-01T00:00:00Z", instagram_en: "2026-10-02T00:00:00Z" });
  assert.deepEqual(posteosPendientes([viejo, pub("2", { talle: "6" })], AHORA), []);
});

test("espera media hora antes de postear", () => {
  assert.deepEqual(posteosPendientes([pub("1", { creado_en: "2027-01-10T11:45:00Z" })], AHORA), []);
});

test("lo último que se publicó sale primero", () => {
  const lista = [pub("2", { titulo: "Careta", creado_en: "2027-01-06T00:00:00Z" }), pub("1")];
  assert.deepEqual(posteosPendientes(lista, AHORA).map((p) => p.id), ["2", "1"]);
});

test("el título no lleva teléfonos ni menciones", () => {
  assert.equal(tituloLimpio("Careta 350N WhatsApp 11 5555-4444"), "Careta 350N WhatsApp");
  assert.equal(tituloLimpio("@juan careta"), "juan careta");
  assert.equal(precioDe([pub("1")]), "US$ 13");
});

test("si quien vende pidió que no salga, no sale", () => {
  assert.deepEqual(posteosPendientes([pub("1", { en_instagram: false })], AHORA), []);
});

test("cada país tiene su cola", () => {
  const lista = [pub("1"), pub("2", { zonas: ["chile"] }), pub("3", { zonas: ["brasil"], titulo: "Careta" })];
  assert.deepEqual(posteosPendientes(lista, AHORA).map((p) => p.ids), [["1"]]);
  const chile = posteosPendientes(lista, AHORA, "CL");
  assert.deepEqual(chile.map((p) => p.ids), [["2"]]);
  assert.match(chile[0].datos, /Entrega en Chile/);
  assert.deepEqual(posteosPendientes(lista, AHORA, "PE"), []);
});

test("encuentra el producto por su posteo o su historia", () => {
  const ya = { instagram_post_id: "10", instagram_historia_id: "20" };
  const lista = [pub("1", { ...ya, talle: "8", monto: 23 }), pub("2", { ...ya, talle: "6", monto: 18 }), pub("3", { titulo: "Careta" })];
  assert.match(productoDelPosteo(lista, "10")!.datos, /US\$ 18 a 23[\s\S]*Talles 6 y 8/);
  assert.equal(productoDelPosteo(lista, "20")!.titulo, "Guante");
  assert.equal(productoDelPosteo(lista, "99"), null);
});

test("lo de Brasil sale en portugués y el resto en castellano", () => {
  const br = { zonas: ["brasil"], titulo: "Careta — talle 8", armas_compatibles: ["sable"], estado: "usado_bueno" };
  const lista = [pub("1", { ...br, talle: "6", mano: "diestro", monto: 1200 }), pub("2", { ...br, talle: "8", mano: "zurdo", monto: 1500 })];
  const enPt = lista.map((p) => ({ ...p, instagram_post_id: "10" }));
  const datos = productoDelPosteo(enPt, "10")!.datos;
  assert.equal(datos, "US$ 1.200 a 1.500\nUsado — bom · Tamanhos 6 e 8 · Destro e canhoto\nEntrega no Brasil");
  const [p] = posteosPendientes(lista, AHORA, "BR");
  assert.equal(p.titulo, "Máscara");
  assert.match(p.cierre, /^Veja o anúncio e fale com quem vende: esgrimarket\.com\.ar\/i\//);
  assert.match(p.cierre, /#esgrima #fencing #sabre #equipamentodeesgrima #esgrimarket$/);

  const [es] = posteosPendientes([pub("1", { armas_compatibles: ["sable"], mano: "diestro" })], AHORA);
  assert.equal(es.datos, "US$ 13\nNuevo · Diestro\nEntrega en Ciudad de Buenos Aires");
  assert.match(es.cierre, /^Ver la publicación y contactar a quien vende: .*\n\n#esgrima #fencing #sable #equipodeesgrima #esgrimarket$/);
});
