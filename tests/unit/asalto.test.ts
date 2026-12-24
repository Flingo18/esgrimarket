import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { ajustar, type Asalto, arrancarOParar, esperaExtra, minutoExtra, nuevoAsalto, quedan, quitar, reloj, tarjeta, tic, toque } from "../../src/lib/desafios/asalto.ts";
import { conSigno, faltaParaSubir } from "../../src/lib/desafios/tipos.ts";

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
  assert.equal(faltaParaSubir(200), null);
  assert.deepEqual([conSigno(3), conSigno(0), conSigno(-1)], ["+3", "0", "−1"]);
});
