import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { ajustar, type Asalto, arrancarOParar, esperaExtra, minutoExtra, nuevoAsalto, quedan, quitar, reloj, tarjeta, tic, toque } from "../../src/lib/desafios/asalto.ts";
import { type Competidor, conSigno, type Desafio, enRiesgo, faltaParaSubir, lunesDe, UMBRALES } from "../../src/lib/desafios/tipos.ts";
import { TEXTOS } from "../../src/lib/desafios/textos.ts";

const con = (a: number, b: number, resto: Partial<Asalto> = {}): Asalto => ({ ...nuevoAsalto(), marcador: [a, b], ...resto });
const alCero = (a: Asalto) => tic({ ...a, corriendo: true, desde: 0, restante: 1000 }, 1000);

describe("reloj del asalto", () => {
  test("cuenta hacia atrás y se puede parar", () => {
    const a = arrancarOParar(nuevoAsalto(), 0);
    assert.equal(reloj(quedan(a, 60_000)), "2:00");
    const b = arrancarOParar(a, 60_000);
    assert.equal(quedan(b, 999_999), 120_000);
  });

  test("a 15 toques termina y no se puede seguir sumando", () => {
    const a = toque(con(14, 9), 0, 0);
    assert.deepEqual(a.fin, { ganador: 0, motivo: "toques" });
    assert.equal(toque(a, 1, 0), a);
  });

  test("un toque para el reloj", () => {
    const a = toque(arrancarOParar(nuevoAsalto(), 0), 1, 30_000);
    assert.equal(a.corriendo, false);
    assert.equal(a.restante, 150_000);
  });

  test("segunda amarilla es roja y da toque al rival; negra termina", () => {
    let a = tarjeta(nuevoAsalto(), 0, "amarilla", 0);
    assert.deepEqual(a.marcador, [0, 0]);
    a = tarjeta(a, 0, "amarilla", 0);
    assert.deepEqual([a.marcador, a.tarjetas[0].rojas], [[0, 1], 1]);
    assert.deepEqual(tarjeta(con(10, 2), 0, "negra", 0).fin, { ganador: 1, motivo: "tarjeta_negra" });
  });

  test("entre períodos arranca solo el descanso, y después espera el Allez", () => {
    const d = alCero(con(3, 2));
    assert.equal(d.descanso && d.corriendo, true);
    const s = tic(d, 1000 + 60_000);
    assert.deepEqual([s.descanso, s.periodo, s.corriendo, s.restante], [false, 2, false, 180_000]);
  });

  test("al final del tiempo: gana el que va arriba; empatados, minuto extra con prioridad", () => {
    assert.deepEqual(alCero(con(3, 7, { periodo: 3 })).fin, { ganador: 1, motivo: "tiempo" });
    const e = alCero(con(7, 7, { periodo: 3 }));
    assert.equal(e.fin, null);
    assert.equal(esperaExtra(e, 1000), true);
    const x = minutoExtra(e, 1, 1000);
    assert.deepEqual(toque(x, 0, 1000).fin, { ganador: 0, motivo: "tiempo" });
    assert.deepEqual(alCero(x).fin, { ganador: 1, motivo: "prioridad" });
  });

  test("corregir el reloj nunca lo deja en cero ni pasa el tope; sacar un toque no baja de 0", () => {
    const a = con(0, 0, { restante: 50_000 });
    assert.equal(ajustar(a, -1, 0), a);
    assert.equal(ajustar(nuevoAsalto(), 1, 0).restante, 180_000);
    assert.equal(quitar(a, 0, 0), a);
  });
});

test("cuánto falta para subir de nivel", () => {
  assert.deepEqual(faltaParaSubir(0), { faltan: 10, nivel: 2 });
  assert.deepEqual(faltaParaSubir(10), { faltan: 12, nivel: 3 });
  assert.deepEqual(faltaParaSubir(200), { faltan: 3, nivel: 11 });
  assert.equal(faltaParaSubir(563), null);
  assert.equal(TEXTOS.desafios.rangos.length, UMBRALES.length + 1);
  assert.deepEqual([conSigno(3), conSigno(0), conSigno(-1)], ["+3", "0", "−1"]);
});

test("avisa que va a perder un punto solo si esta semana no tiró y tiene qué perder", () => {
  assert.equal(lunesDe("2027-01-03"), "2026-12-28");
  assert.equal(lunesDe("2027-01-04"), "2027-01-04");
  const c = (puntos: number) => ({ id: "a", suspendido: false, armas: [{ puntos }] }) as unknown as Competidor;
  const d = (fecha_asalto: string) => [{ yo_id: "a", estado: "confirmado", fecha_asalto }] as unknown as Desafio[];
  assert.equal(enRiesgo(c(5), d("2027-02-07"), "2027-02-10"), true);
  assert.equal(enRiesgo(c(5), d("2027-02-08"), "2027-02-10"), false);
  assert.equal(enRiesgo(c(0), [], "2027-02-10"), false);
  assert.equal(enRiesgo(c(5), [], "2027-01-31"), false);
});
