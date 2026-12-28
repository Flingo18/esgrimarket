import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, test } from "node:test";
import { INICIO_SEMANAL } from "../../src/lib/desafios/tipos.ts";
import { type Base, crearBase, crearUsuario, fallaCon } from "./harness.ts";

/** Como `comoUsuario`, pero lo que escribe queda (un desafío son varios pasos). */
async function como<T = unknown>(db: Base, userId: string | null, sql: string, params: unknown[] = []): Promise<T> {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId } : { role: "anon" })]);
    await db.exec(userId ? "set local role authenticated" : "set local role anon");
    const { rows } = await db.query<{ r: T }>(sql, params);
    await db.exec("commit");
    return rows[0]?.r;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
}

/** Fecha de nacimiento de alguien que cumplió `edad` hace unos meses. */
const naceCon = (edad: number) => {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - 3);
  d.setUTCFullYear(d.getUTCFullYear() - edad);
  return d.toISOString().slice(0, 10);
};
const hoy = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });

let n = 0;
async function persona(db: Base, nombre: string, edad: number, op: { armas?: string[]; sala?: string; user?: string } = {}) {
  n++;
  const user = op.user ?? (await crearUsuario(db, `${nombre.toLowerCase()}${n}@x.test`));
  const id = await como<string>(db, user, "select public.registrar_competidor($1,$2,'Pérez',$3,$4,$5,'Adulto Responsable',$6,'11 5555-0000',true) as r", [
    edad < 18, nombre, naceCon(edad), op.armas ?? ["espada"], op.sala ?? null, `54911${String(10000000 + n)}`,
  ]);
  return { user, id };
}
type P = { user: string; id: string };

const desafiar = (db: Base, a: P, b: P, arma = "espada") => como<string>(db, a.user, "select public.crear_desafio($1,$2,$3) as r", [a.id, b.id, arma]);
const ver = (db: Base, p: P, id: string) => como<Record<string, never>>(db, p.user, "select public.ver_desafio($1) as r", [id]);
const responder = (db: Base, p: P, id: string, si = true) => como(db, p.user, "select public.responder_desafio($1,$2) as r", [id, si]);
const informar = (db: Base, p: P, id: string, ganador = "retador", tr = 15, td = 8, motivo = "toques") =>
  como(db, p.user, "select public.informar_resultado($1,$2,$3,$4,$5,'{}',$6) as r", [id, ganador, tr, td, motivo, hoy()]);
const coincidir = (db: Base, p: P, id: string, si = true) => como(db, p.user, "select public.responder_resultado($1,$2) as r", [id, si]);
async function asalto(db: Base, a: P, b: P, ganador = "retador") {
  const id = await desafiar(db, a, b);
  await responder(db, b, id);
  await informar(db, a, id, ganador, ganador === "retador" ? 15 : 8, ganador === "retador" ? 8 : 15);
  await coincidir(db, b, id);
  return id;
}
type Fila = { id: string; nombre: string; puntos: number; ganados: number; posicion: number; sala: string | null };
const ranking = (db: Base, arma: string | null = null) => como<Fila[]>(db, null, "select public.ranking_publico($1) as r", [arma]);

/** Que para la base hoy sea otro día. */
const fijarHoy = (db: Base, fecha: string) =>
  db.exec(`create or replace function public.d_hoy() returns date language sql stable set search_path = '' as $$ select date '${fecha}'; $$`);

describe("desafíos: reglas puras", () => {
  test("categorías de edad y quién desafía a quién", async () => {
    const db = await crearBase();
    for (const [edad, cat] of [[10, 0], [11, 1], [13, 2], [15, 3], [16, 3], [17, 4], [19, 4], [20, 5], [39, 5], [40, 6]]) {
      const { rows } = await db.query<{ c: number }>("select public.d_categoria($1) as c", [naceCon(edad)]);
      assert.equal(rows[0].c, cat, `edad ${edad}`);
    }
    const { rows } = await db.query<{ a: number; b: number; ok: boolean }>(
      "select a, b, public.d_puede_desafiar(a, b) as ok from generate_series(0,6) a, generate_series(0,6) b",
    );
    for (const { a, b, ok } of rows) {
      const esperado = a === 6 ? b >= 5 : b >= a && b <= 5;
      assert.equal(ok, esperado, `${a} → ${b}`);
    }
  });

  test("puntos por nivel de cada uno, y los 100 niveles", async () => {
    const db = await crearBase();
    const v = async (sql: string) => (await db.query<{ v: number }>(`select ${sql} as v`)).rows[0].v;
    assert.deepEqual(await Promise.all([1, 40, 41, 45, 46, 54, 55, 60, 64, 65, 100].map((r) => v(`public.d_puntos_ganar(50, ${r})`))), [1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6]);
    assert.deepEqual(await Promise.all([1, 40, 41, 45, 46, 50, 100].map((r) => v(`public.d_puntos_perder(50, ${r})`))), [-1, -1, 0, 0, 1, 1, 1]);
    assert.deepEqual(await Promise.all([0, 1, 2, 9, 10, 22, 203, 563, 598, 599, 999].map((p) => v(`public.d_nivel(${p})`))), [1, 1, 2, 5, 6, 11, 51, 96, 99, 100, 100]);
  });
});

describe("desafíos: menores", () => {
  test("un menor no se registra solo, y sin aprobación del adulto no hay registro", async () => {
    const db = await crearBase();
    const u = await crearUsuario(db, "nene@x.test");
    const reg = (menor: boolean, edad: number, acepta: boolean) =>
      como(db, u, "select public.registrar_competidor($1,'Juan','Pérez',$2,'{sable}',null,'Ana Pérez','5491112345678','11 1234-5678',$3) as r", [menor, naceCon(edad), acepta]);
    assert.match(await fallaCon(reg(false, 15, true)), /madre, padre o tutor/);
    assert.match(await fallaCon(reg(true, 15, false)), /aprobación/);
    assert.match(await fallaCon(reg(true, 20, true)), /cumplió 18/);
    await reg(true, 15, true);
    const { rows } = await db.query<{ aprobado_por: string; ok: boolean }>("select aprobado_por, aprobado_en is not null as ok from public.competidores");
    assert.deepEqual(rows, [{ aprobado_por: u, ok: true }]);
    // Ni siquiera el servidor puede guardar un menor sin aprobación.
    assert.match(await fallaCon(db.query("update public.competidores set aprobado_en = null")), /check/);
  });

  test("un adulto no encuentra, no ve ni desafía a un menor; el menor sí al adulto", async () => {
    const db = await crearBase();
    const nene = await persona(db, "Tomás", 12);
    const adulto = await persona(db, "Carlos", 30);
    const buscar = (p: P) => como<{ id: string; nombre: string }[]>(db, p.user, "select public.buscar_rivales($1,'espada') as r", [p.id]);
    assert.deepEqual(await buscar(adulto), []);
    assert.equal(await como(db, adulto.user, "select public.perfil_competidor($1,$2) as r", [adulto.id, nene.id]), null);
    assert.match(await fallaCon(desafiar(db, adulto, nene)), /categoría de edad/);
    assert.deepEqual((await buscar(nene)).map((x) => x.id), [adulto.id]);
    await desafiar(db, nene, adulto);
  });

  test("Mayores ve a un Master pero no lo desafía; el Master sí a Mayores", async () => {
    const db = await crearBase();
    const mayor = await persona(db, "Carlos", 30);
    const master = await persona(db, "Diego", 50);
    const nene = await persona(db, "Tomás", 12);
    const buscar = (p: P) => como<{ id: string; puede: boolean }[]>(db, p.user, "select public.buscar_rivales($1,'espada') as r", [p.id]);
    const ids = async (p: P) => (await buscar(p)).map((x) => [x.id, x.puede]);
    assert.deepEqual(await ids(mayor), [[master.id, false]]);
    assert.deepEqual(await ids(master), [[mayor.id, true]]);
    assert.deepEqual(await ids(nene), [[mayor.id, true]]);
    const perfil = await como<{ puedo_desafiar: boolean }>(db, mayor.user, "select public.perfil_competidor($1,$2) as r", [mayor.id, master.id]);
    assert.equal(perfil.puedo_desafiar, false);
    assert.match(await fallaCon(desafiar(db, mayor, master)), /categoría de edad/);
    await desafiar(db, master, mayor);
  });

  test("el rival ve inicial del apellido y el teléfono del adulto, recién al aceptar", async () => {
    const db = await crearBase();
    const nene = await persona(db, "Tomás Ignacio", 12);
    const adulto = await persona(db, "Carlos", 30);
    const id = await desafiar(db, nene, adulto);
    const antes = (await ver(db, adulto, id)) as Record<string, unknown>;
    assert.equal(antes.rival, "Tomás P.");
    assert.equal(antes.contacto, null);
    await responder(db, adulto, id);
    const c = (await ver(db, adulto, id)) as Record<string, { nombre: string; telefono: string; es_responsable: boolean }>;
    assert.equal(c.contacto.nombre, "Adulto Responsable");
    assert.equal(c.contacto.es_responsable, true);
    await informar(db, nene, id);
    await coincidir(db, adulto, id);
    assert.equal(((await ver(db, adulto, id)) as Record<string, unknown>).contacto, null);
    assert.equal((await ranking(db)).find((f) => f.id === nene.id)?.nombre, "Tomás P.");
  });
});

describe("desafíos: recorrido", () => {
  test("solo misma arma, no a la misma cuenta, uno abierto por par", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25, { armas: ["espada", "florete"] });
    const b = await persona(db, "Bea", 25);
    const hijo = await persona(db, "Hijo", 12, { user: b.user });
    assert.match(await fallaCon(desafiar(db, a, b, "florete")), /misma arma/);
    assert.match(await fallaCon(desafiar(db, hijo, b)), /misma cuenta/);
    await desafiar(db, a, b);
    assert.match(await fallaCon(desafiar(db, b, a)), /abierto/);
  });

  test("puntúa recién cuando el rival confirma; quien informó no se confirma solo", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const id = await desafiar(db, a, b);
    assert.match(await fallaCon(responder(db, a, id)), /contestar/);
    await responder(db, b, id);
    await informar(db, a, id);
    assert.deepEqual(await ranking(db), []);
    assert.match(await fallaCon(coincidir(db, a, id)), /rival/);
    await coincidir(db, b, id);
    assert.deepEqual((await ranking(db, "espada")).map((f) => [f.nombre, f.puntos]), [["Ana Pérez", 3], ["Bea Pérez", 1]]);
    assert.deepEqual(await ranking(db, "sable"), []);
  });

  test("tanteos imposibles se rechazan", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const id = await desafiar(db, a, b);
    await responder(db, b, id);
    for (const [g, tr, td, m] of [["retador", 8, 15, "toques"], ["retador", 12, 8, "toques"], ["retador", 7, 7, "tiempo"], ["retador", 8, 7, "prioridad"], ["retador", 16, 3, "toques"]] as const) {
      assert.match(await fallaCon(informar(db, a, id, g, tr, td, m)), /tanteo/);
    }
    await informar(db, a, id, "desafiado", 7, 7, "prioridad");
  });

  test("contra el mismo rival suman 2 asaltos por mes", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    for (let i = 0; i < 4; i++) await asalto(db, a, b);
    const r = await ranking(db);
    assert.deepEqual(r.map((f) => [f.nombre, f.puntos, f.ganados]), [["Ana Pérez", 6, 4], ["Bea Pérez", 2, 0]]);
  });

  test("los puntos no bajan de 0 y después suben desde ahí", async () => {
    const db = await crearBase();
    await fijarHoy(db, "2026-05-01");
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    await db.query(
      `insert into public.desafios (arma, retador_id, desafiado_id, estado, nivel_retador, nivel_desafiado, vence_en, ganador,
         toques_retador, toques_desafiado, motivo, fecha_asalto, confirmado_en, puntos_retador)
       select 'espada', $1, $2, 'confirmado', 1, 1, now(), 'retador', 15, 0, 'toques', d::date, now(), p
       from (values ('2026-01-01', -1), ('2026-02-01', -1), ('2026-03-01', 3), ('2026-04-01', -1)) v(d, p)`,
      [a.id, b.id],
    );
    const { rows } = await db.query<{ puntos: number }>("select puntos from public.desafio_marcadores where competidor_id = $1", [a.id]);
    assert.equal(rows[0].puntos, 2);
  });

  test("si no coinciden va a disputa y la resuelve solo un administrador", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const id = await desafiar(db, a, b);
    await responder(db, b, id);
    await informar(db, a, id);
    await coincidir(db, b, id, false);
    const sql = "select public.admin_resolver_disputa($1,'desafiado',9,15,'toques') as r";
    assert.match(await fallaCon(como(db, a.user, sql, [id])), /permiso/);
    const felipe = await crearUsuario(db, "admin@x.test");
    await db.query("update public.perfiles set rol = 'admin' where id = $1", [felipe]);
    const panel = await como<{ disputas: unknown[] }>(db, felipe, "select public.admin_desafios() as r");
    assert.equal(panel.disputas.length, 1);
    await como(db, felipe, sql, [id]);
    assert.equal((await ranking(db))[0].nombre, "Bea Pérez");
  });

  test("vencer no resta puntos; un resultado sin contestar pasa a disputa", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const c = await persona(db, "Cora", 25);
    const uno = await desafiar(db, a, b);
    const dos = await desafiar(db, a, c);
    await responder(db, c, dos);
    await informar(db, a, dos);
    await db.exec("update public.desafios set vence_en = now() - interval '1 minute'");
    await como(db, a.user, "select public.mis_desafios() as r");
    const { rows } = await db.query<{ id: string; estado: string }>("select id, estado from public.desafios");
    assert.equal(rows.find((r) => r.id === uno)?.estado, "vencido");
    assert.equal(rows.find((r) => r.id === dos)?.estado, "disputa");
    assert.deepEqual(await ranking(db), []);
  });

  test("reseña: una por asalto confirmado, con etiquetas de la lista", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const id = await asalto(db, a, b);
    const resenar = (et: string[]) => como(db, a.user, "select public.resenar_rival($1,4,$2) as r", [id, et]);
    assert.match(await fallaCon(resenar(["insulto"])), /check/);
    await resenar(["puntual"]);
    assert.match(await fallaCon(resenar([])), /reseña/);
    const p = await como<{ estrellas: number; etiquetas: unknown }>(db, a.user, "select public.perfil_competidor($1,$2) as r", [a.id, b.id]);
    assert.equal(Number(p.estrellas), 4);
    assert.deepEqual(p.etiquetas, { puntual: 1 });
  });

  test("reportar bloquea a los dos y cancela lo abierto", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const id = await desafiar(db, a, b);
    await responder(db, b, id);
    await como(db, b.user, "select public.reportar_competidor($1,$2,'trato') as r", [b.id, a.id]);
    const v = (await ver(db, a, id)) as Record<string, unknown>;
    assert.equal(v.estado, "cancelado");
    assert.equal(v.contacto, null);
    assert.match(await fallaCon(desafiar(db, a, b)), /disponible/);
  });
});

describe("desafíos: privacidad y permisos", () => {
  test("nadie lee las tablas directo ni llama a las funciones internas", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    for (const t of ["competidores", "desafios", "desafio_resenas", "desafio_reportes", "desafio_movimientos", "desafio_inactividad", "desafio_marcadores"]) {
      assert.match(await fallaCon(como(db, a.user, `select 1 as r from public.${t}`)), /permission denied/, t);
      assert.match(await fallaCon(como(db, null, `select 1 as r from public.${t}`)), /permission denied/, t);
    }
    const { rows } = await db.query<{ f: string; anon: boolean; auth: boolean }>(
      `select proname as f, has_function_privilege('anon', oid, 'execute') as anon, has_function_privilege('authenticated', oid, 'execute') as auth
       from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'd\\_%' or proname like '%desafio%'
         or proname like '%competidor%' or proname like 'ranking%')`,
    );
    assert.deepEqual(rows.filter((r) => r.anon).map((r) => r.f).sort(), ["ranking_grupos", "ranking_publico", "ranking_salas"]);
    assert.deepEqual(rows.filter((r) => r.auth && (r.f.startsWith("d_") || r.f.includes("avisar"))), []);
  });

  test("un tercero no ve ni toca un desafío ajeno, ni actúa por otro", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    const c = await persona(db, "Cora", 25);
    const id = await desafiar(db, a, b);
    assert.match(await fallaCon(ver(db, c, id)), /permiso/);
    assert.match(await fallaCon(responder(db, c, id)), /permiso/);
    assert.match(await fallaCon(como(db, c.user, "select public.crear_desafio($1,$2,'espada') as r", [a.id, b.id])), /permiso/);
    assert.match(await fallaCon(como(db, c.user, "select public.baja_competidor($1) as r", [a.id])), /permiso/);
  });

  test("el ranking público no trae teléfono, mail, edad ni nacimiento", async () => {
    const db = await crearBase();
    const dueño = await crearUsuario(db, "propone@x.test");
    const sala = (await db.query<{ id: string }>("insert into public.salas (nombre, situacion, propuesta_por) values ('Sala Nueva','pendiente',$1) returning id", [dueño])).rows[0].id;
    assert.match(await fallaCon(persona(db, "Otro", 25, { sala })), /sala de la lista/);
    const a = await persona(db, "Ana", 25, { sala, user: dueño });
    const b = await persona(db, "Tomi", 12);
    await asalto(db, b, a);
    const r = await ranking(db);
    assert.deepEqual(Object.keys(r[0]).sort(), ["armas", "ganados", "id", "mio", "nivel", "nombre", "perdidos", "posicion", "puntos", "sala", "toques"]);
    // Una sala propuesta no aparece hasta que se aprueba.
    assert.equal(r.find((f) => f.id === a.id)?.sala, null);
    await db.query("update public.salas set situacion = 'aprobada' where id = $1", [sala]);
    assert.equal((await ranking(db)).find((f) => f.id === a.id)?.sala, "Sala Nueva");
  });

  test("la baja borra los datos y el rival conserva sus puntos", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    await asalto(db, a, b);
    await como(db, b.user, "select public.baja_competidor($1) as r", [b.id]);
    assert.deepEqual((await ranking(db)).map((f) => [f.nombre, f.puntos]), [["Ana Pérez", 3]]);
    const { rows } = await db.query("select nombre, apellido, fecha_nacimiento, user_id from public.competidores where id = $1", [b.id]);
    assert.deepEqual(rows, [{ nombre: "-", apellido: "", fecha_nacimiento: null, user_id: null }]);
  });

  test("borrar la cuenta borra los datos del esgrimista y cancela lo abierto", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Tomi", 12);
    await asalto(db, b, a);
    const abierto = await desafiar(db, b, a);
    await db.query("delete from auth.users where id = $1", [b.user]);
    const { rows } = await db.query("select nombre, apellido, adulto_nombre, fecha_nacimiento, user_id, baja_en is not null as baja from public.competidores where id = $1", [b.id]);
    assert.deepEqual(rows, [{ nombre: "-", apellido: "", adulto_nombre: null, fecha_nacimiento: null, user_id: null, baja: true }]);
    assert.equal(((await ver(db, a, abierto)) as Record<string, unknown>).estado, "cancelado");
    assert.deepEqual((await ranking(db)).map((f) => f.id), [a.id]);
  });

  test("una cuenta suspendida en Esgrimarket no figura ni participa", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    await asalto(db, a, b);
    await db.query("update public.perfiles set suspendido = true where id = $1", [a.user]);
    assert.deepEqual((await ranking(db)).map((f) => f.id), [b.id]);
    assert.match(await fallaCon(desafiar(db, a, b)), /suspendida/);
    assert.match(await fallaCon(desafiar(db, b, a)), /disponible/);
  });

  test("el teléfono es el de la cuenta y no se guarda cualquier cosa", async () => {
    const db = await crearBase();
    const a = await persona(db, "Ana", 25);
    const editar = (tel: string) => como(db, a.user, "select public.editar_competidor($1,'{sable}',null,$2,'11 2222-3333') as r", [a.id, tel]);
    assert.match(await fallaCon(editar("hola")), /teléfono/);
    await editar("5491122223333");
    const { rows } = await db.query("select telefono_e164, telefono_visible, nombre from public.perfiles where id = $1", [a.user]);
    assert.deepEqual(rows, [{ telefono_e164: "5491122223333", telefono_visible: "11 2222-3333", nombre: "Ana Pérez" }]);
  });
});

describe("desafíos: ranking de salas", () => {
  type FilaSala = { nombre: string; puntos: number; ganados: number; asaltos: number; esgrimistas: number; posicion: number; mia: boolean };
  const salas = (db: Base, arma: string | null = null, user: string | null = null) =>
    como<FilaSala[]>(db, user, "select public.ranking_salas($1) as r", [arma]);
  const crearSala = async (db: Base, nombre: string, situacion = "aprobada") =>
    (await db.query<{ id: string }>("insert into public.salas (nombre, situacion) values ($1,$2) returning id", [nombre, situacion])).rows[0].id;

  test("suma entre salas distintas; ni en la misma sala ni si a uno le falta", async () => {
    const db = await crearBase();
    const [norte, sur] = [await crearSala(db, "Norte"), await crearSala(db, "Sur")];
    const a = await persona(db, "Ana", 25, { sala: norte });
    const b = await persona(db, "Bea", 25, { sala: norte });
    const c = await persona(db, "Cora", 25, { sala: sur });
    const d = await persona(db, "Dana", 25);
    await asalto(db, a, b);
    await asalto(db, a, d);
    assert.deepEqual(await salas(db), []);
    await asalto(db, b, c);
    const r = await salas(db, null, c.user);
    assert.deepEqual(r.map((f) => [f.nombre, f.puntos, f.ganados, f.asaltos, f.esgrimistas, f.posicion, f.mia]), [
      ["Norte", 3, 1, 1, 1, 1, false],
      ["Sur", 1, 0, 1, 1, 2, true],
    ]);
    assert.deepEqual(Object.keys(r[0]).sort(), ["asaltos", "esgrimistas", "ganados", "id", "mia", "nombre", "posicion", "puntos"]);
    assert.equal((await salas(db, "espada")).length, 2);
    assert.deepEqual(await salas(db, "sable"), []);
  });

  test("los puntos quedan en la sala por la que tiró, aunque cambie de sala o se dé de baja", async () => {
    const db = await crearBase();
    const [norte, sur] = [await crearSala(db, "Norte"), await crearSala(db, "Sur")];
    const a = await persona(db, "Ana", 25, { sala: norte });
    const b = await persona(db, "Bea", 25, { sala: sur });
    const id = await desafiar(db, a, b);
    await responder(db, b, id);
    await db.query("update public.competidores set sala_id = $1 where id = $2", [sur, a.id]);
    await informar(db, a, id);
    await coincidir(db, b, id);
    const esperado = [["Norte", 3], ["Sur", 1]];
    assert.deepEqual((await salas(db)).map((f) => [f.nombre, f.puntos]), esperado);
    await como(db, a.user, "select public.baja_competidor($1) as r", [a.id]);
    assert.deepEqual((await salas(db)).map((f) => [f.nombre, f.puntos]), esperado);
  });

  test("vale el máximo de 2 por mes, no cuentan los suspendidos ni una sala sin aprobar", async () => {
    const db = await crearBase();
    const [norte, sur] = [await crearSala(db, "Norte"), await crearSala(db, "Sur")];
    const a = await persona(db, "Ana", 25, { sala: norte });
    const b = await persona(db, "Bea", 25, { sala: sur });
    for (let i = 0; i < 3; i++) await asalto(db, a, b);
    assert.deepEqual((await salas(db)).map((f) => [f.nombre, f.puntos]), [["Norte", 6], ["Sur", 2]]);
    await db.query("update public.competidores set suspendido = true where id = $1", [a.id]);
    assert.deepEqual((await salas(db)).map((f) => f.nombre), ["Sur"]);
    await db.query("update public.salas set situacion = 'pendiente' where id = $1", [norte]);
    assert.deepEqual(await salas(db), []);
  });

  test("cada sala suma en su federación y en su país; sin federación, solo en el país", async () => {
    const db = await crearBase();
    const grupos = (por: string, arma: string | null = null, user: string | null = null) =>
      como<{ id: string; puntos: number; ganados: number; salas: number; posicion: number; mia: boolean }[]>(
        db, user, "select public.ranking_grupos($1,$2) as r", [por, arma]);
    const [norte, sur, este, uru] = [await crearSala(db, "Norte"), await crearSala(db, "Sur"), await crearSala(db, "Este"), await crearSala(db, "Uru")];
    await db.query("update public.salas set federacion = 'fecba' where id in ($1,$2)", [norte, sur]);
    await db.query("update public.salas set pais = 'UY' where id = $1", [uru]);
    const a = await persona(db, "Ana", 25, { sala: norte });
    const b = await persona(db, "Bea", 25, { sala: sur });
    const c = await persona(db, "Cora", 25, { sala: este });
    const u = await persona(db, "Uma", 25, { sala: uru });
    await asalto(db, a, b);
    assert.deepEqual((await grupos("federacion")).map((f) => [f.id, f.puntos, f.ganados, f.salas]), [["fecba", 4, 1, 2]]);
    await asalto(db, u, c);
    assert.deepEqual((await grupos("pais", null, u.user)).map((f) => [f.id, f.puntos, f.salas, f.posicion, f.mia]), [
      ["AR", 5, 3, 1, false],
      ["UY", 3, 1, 2, true],
    ]);
    assert.deepEqual((await grupos("federacion")).map((f) => [f.id, f.puntos]), [["fecba", 4]]);
    assert.deepEqual(await grupos("pais", "sable"), []);
    assert.deepEqual(await grupos("otra"), []);
    const sql = await readFile(join(import.meta.dirname, "..", "..", "supabase", "ranking-de-federaciones.sql"), "utf8");
    await db.exec(sql);
    assert.equal((await grupos("federacion"))[0].puntos, 4);
  });

  test("al instalarlo toma los desafíos ya aceptados, y correrlo dos veces no cambia nada", async () => {
    const db = await crearBase();
    const [norte, sur] = [await crearSala(db, "Norte"), await crearSala(db, "Sur")];
    const a = await persona(db, "Ana", 25, { sala: norte });
    const b = await persona(db, "Bea", 25, { sala: sur });
    await asalto(db, a, b);
    await db.exec("update public.desafios set sala_retador_id = null, sala_desafiado_id = null");
    assert.deepEqual(await salas(db), []);
    const sql = await readFile(join(import.meta.dirname, "..", "..", "supabase", "ranking-de-salas.sql"), "utf8");
    await db.exec(sql);
    await db.exec(sql);
    assert.deepEqual((await salas(db)).map((f) => [f.nombre, f.puntos]), [["Norte", 3], ["Sur", 1]]);
  });
});

describe("desafíos: semanas sin tirar", () => {
  /** Los casos están pensados con las semanas contando desde el lunes 28/12/2026. */
  const baseDesdeDiciembre = async () => {
    const db = await crearBase();
    await db.exec("create or replace function public.d_inicio_semanal() returns date language sql immutable set search_path = '' as $$ select date '2026-12-28'; $$");
    return db;
  };

  test("la fecha de inicio es la misma en la base y en el sitio, y es lunes", async () => {
    const db = await crearBase();
    const { rows } = await db.query<{ d: string; dia: number }>("select public.d_inicio_semanal()::text as d, extract(isodow from public.d_inicio_semanal())::int as dia");
    assert.deepEqual(rows, [{ d: INICIO_SEMANAL, dia: 1 }]);
  });

  const anotar = (db: Base, a: P, b: P, fecha: string, arma = "espada", puntos = 3) =>
    db.query(
      `insert into public.desafios (arma, retador_id, desafiado_id, estado, nivel_retador, nivel_desafiado, vence_en, ganador,
         toques_retador, toques_desafiado, motivo, fecha_asalto, confirmado_en, puntos_retador, puntos_desafiado)
       values ($1, $2, $3, 'confirmado', 20, 20, now(), 'retador', 15, 0, 'toques', $4, now(), $5, 1)`,
      [arma, a.id, b.id, fecha, puntos],
    );
  const puntosDe = async (db: Base, p: P, arma = "espada") =>
    (await db.query<{ puntos: number }>("select puntos from public.desafio_marcadores where competidor_id = $1 and arma = $2", [p.id, arma])).rows[0]?.puntos;

  test("resta 1 por semana entera sin tirar, nunca baja de 0 y después suma desde ahí", async () => {
    const db = await baseDesdeDiciembre();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    await anotar(db, a, b, "2026-12-30");
    // Semana del asalto y la siguiente todavía sin terminar: no resta.
    for (const [hoy, pa, pb] of [["2027-01-03", 3, 1], ["2027-01-10", 3, 1], ["2027-01-11", 2, 0], ["2027-01-18", 1, 0], ["2027-02-22", 0, 0]] as const) {
      await fijarHoy(db, hoy);
      assert.deepEqual([await puntosDe(db, a), await puntosDe(db, b)], [pa, pb], hoy);
    }
    await anotar(db, a, b, "2027-02-22");
    assert.equal(await puntosDe(db, a), 3);
    const r = await ranking(db);
    assert.deepEqual(r.map((f) => [f.nombre, f.puntos, f.ganados]), [["Ana Pérez", 3, 2], ["Bea Pérez", 1, 0]]);
  });

  test("un asalto de cualquier arma alcanza; un arma nueva no arrastra semanas viejas", async () => {
    const db = await baseDesdeDiciembre();
    const a = await persona(db, "Ana", 25, { armas: ["espada", "sable"] });
    const b = await persona(db, "Bea", 25, { armas: ["espada", "sable"] });
    await anotar(db, a, b, "2026-12-30");
    await anotar(db, a, b, "2027-01-17", "sable");
    await fijarHoy(db, "2027-01-20");
    // Solo la semana del 4 al 10 quedó vacía, y en sable todavía no había tirado.
    assert.equal(await puntosDe(db, a, "espada"), 2);
    assert.equal(await puntosDe(db, a, "sable"), 3);
  });

  test("las semanas anteriores al inicio no restan, y lo que se confirma tarde devuelve el punto", async () => {
    const db = await baseDesdeDiciembre();
    const a = await persona(db, "Ana", 25);
    const b = await persona(db, "Bea", 25);
    await anotar(db, a, b, "2026-10-05");
    await fijarHoy(db, "2027-01-03");
    assert.equal(await puntosDe(db, a), 3);
    await fijarHoy(db, "2027-01-04");
    assert.equal(await puntosDe(db, a), 2);
    await anotar(db, a, b, "2027-01-02");
    assert.equal(await puntosDe(db, a), 6);
  });

  test("las salas no pierden puntos por semana", async () => {
    const db = await baseDesdeDiciembre();
    const sala = async (n: string) => (await db.query<{ id: string }>("insert into public.salas (nombre) values ($1) returning id", [n])).rows[0].id;
    const a = await persona(db, "Ana", 25, { sala: await sala("Norte") });
    const b = await persona(db, "Bea", 25, { sala: await sala("Sur") });
    await asalto(db, a, b);
    await fijarHoy(db, "2027-12-01");
    assert.equal(await puntosDe(db, a), 0);
    assert.deepEqual((await como<{ puntos: number }[]>(db, null, "select public.ranking_salas() as r")).map((f) => f.puntos), [3, 1]);
  });
});
