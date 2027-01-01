-- Lectura privada del feedback desde la pagina /reportes/ (src/reportes/).
-- Ejecutar ENTERO en el SQL Editor del proyecto Supabase, despues de feedback.sql.
-- Idempotente. El build no lo usa.
--
-- La primera vez, el resultado de la ultima linea es LA CLAVE: se copia y se pega una
-- sola vez en /reportes/, que la guarda en ese navegador. No se vuelve a mostrar, porque
-- aca solo queda su hash. Volver a correr el archivo no la cambia.
--
-- Clave nueva (se perdio, o se filtro; la anterior deja de andar en el acto):
--   select private.new_feedback_key();
--
-- La tabla `feedback` sigue sin policy de select: la unica puerta es `feedback_inbox`,
-- que no devuelve nada sin la clave. La clave son 244 bits al azar, asi que no hace
-- falta limitar los intentos.

-- `private` no esta expuesto por la API: desde el navegador no se llega a nada de aca.
create schema if not exists private;

create table if not exists private.feedback_key (
  only_row   boolean primary key default true check (only_row),
  key_hash   text not null,
  created_at timestamptz not null default now()
);
alter table private.feedback_key enable row level security;
revoke all on private.feedback_key from public, anon, authenticated;

create or replace function private.new_feedback_key()
returns text
language plpgsql
set search_path = ''
as $$
declare
  k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into private.feedback_key (only_row, key_hash)
  values (true, encode(sha256(convert_to(k, 'UTF8')), 'hex'))
  on conflict (only_row) do update set key_hash = excluded.key_hash, created_at = now();
  return k;
end;
$$;
revoke all on function private.new_feedback_key() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Los mensajes (de a 300, del mas nuevo al mas viejo; `p_before` = id del ultimo que ya
-- se tiene) y los pulgares por juego. `security definer` porque lee una tabla que el
-- navegador no puede leer: por eso lo primero que hace es comparar la clave.
-- ---------------------------------------------------------------------------

create or replace function public.feedback_inbox(p_key text, p_before bigint default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  page_size constant int := 300;
  found_rows jsonb;
begin
  if p_key is null or not exists (
    select 1 from private.feedback_key
    where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  ) then
    raise exception 'feedback_bad_key' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]'::jsonb) into found_rows
  from (
    select id, created_at, kind, game_id, message, player, contact, source, room_code, context
    from public.feedback
    where kind not in ('like', 'dislike') and (p_before is null or id < p_before)
    order by id desc
    limit page_size + 1
  ) m;

  return jsonb_build_object(
    'messages', case when jsonb_array_length(found_rows) > page_size then found_rows - page_size else found_rows end,
    'more', jsonb_array_length(found_rows) > page_size,
    'votes', (select coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb) from public.feedback_votes v)
  );
end;
$$;
revoke all on function public.feedback_inbox(text, bigint) from public;
grant execute on function public.feedback_inbox(text, bigint) to anon, authenticated;

-- Que la API vea la funcion nueva en el acto.
notify pgrst, 'reload schema';

select case
  when exists (select 1 from private.feedback_key)
    then 'Ya habia una clave. Para cambiarla: select private.new_feedback_key();'
  else private.new_feedback_key()
end as clave_de_reportes;
