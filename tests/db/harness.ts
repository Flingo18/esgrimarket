/**
 * Base de prueba: Postgres en memoria (PGlite) con lo mínimo de Supabase y de
 * Esgrimarket, y el SQL real de `supabase/desafios.sql` y los que le siguen.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

export type Base = PGlite;

export async function crearBase(): Promise<Base> {
  const db = new PGlite();
  await db.exec(await readFile(join(import.meta.dirname, "supabase-stub.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "desafios.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "ranking-de-salas.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "niveles-y-actividad.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "niveles-del-1-al-100.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "ver-masters.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "pais-de-las-salas.sql"), "utf8"));
  await db.exec(await readFile(join(import.meta.dirname, "..", "..", "supabase", "ranking-de-federaciones.sql"), "utf8"));
  return db;
}

/** Crea una cuenta (y por el trigger, su perfil). Devuelve el id. */
export async function crearUsuario(db: Base, email: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>("insert into auth.users (email) values ($1) returning id", [email]);
  return rows[0].id;
}

/** Espera que la promesa falle y devuelve el mensaje de error. */
export async function fallaCon(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("Se esperaba un error y no hubo");
}
