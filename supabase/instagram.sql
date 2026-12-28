-- Esgrimarket · Lo que ya salió en Instagram. Se puede correr más de una vez.
--
-- Lo escribe n8n con la service role key, no el sitio. `instagram_en` se pone
-- ANTES de publicar y es lo que evita que un producto salga dos veces: si algo
-- se corta en el medio, queda marcado. Los ids llegan después, cuando
-- Instagram confirma. Todos los talles de un mismo producto llevan los mismos.

alter table public.publicaciones
  add column if not exists instagram_en timestamptz,
  add column if not exists instagram_post_id text,
  add column if not exists instagram_url text,
  add column if not exists instagram_historia_id text;
