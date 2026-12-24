/** Lo que devuelve una server action de formulario. `null` = todavía no se envió. */
export type Resultado = { ok: boolean; mensaje?: string; campos?: Record<string, string> } | null;

export const ok = (mensaje?: string): Resultado => ({ ok: true, mensaje });
export const falla = (mensaje: string, campos?: Record<string, string>): Resultado => ({ ok: false, mensaje, campos });
