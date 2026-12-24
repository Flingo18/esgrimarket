/** URL pública de una foto del bucket. Aparte, para poder usarla también en el navegador. */
export function urlFoto(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/${path}`;
}
