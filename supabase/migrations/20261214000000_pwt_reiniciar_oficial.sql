-- Volver a empezar el oficial de hoy cuando el equipo cambia con una versión nueva de la web (Jose, 14/12/2026; DEC-129).
-- Una pestaña con la versión anterior pudo enseñar y empezar otro equipo; al retomar con la versión nueva, el jugador vuelve a Hoy y elige
-- otra vez sin gastar el intento. Solo el oficial propio de hoy, en curso, y una vez por día.

create table if not exists pwt.official_restarts (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  restarted_at timestamptz not null default now(),
  primary key (user_id, date)
);
alter table pwt.official_restarts enable row level security;
revoke all on pwt.official_restarts from anon, authenticated;

create or replace function pwt.restart_official(p_date date) returns void
language plpgsql volatile security definer set search_path = pwt, pg_temp
as $$
declare
  uid uuid := pwt.require_user();
begin
  if p_date is distinct from pwt.madrid_today() then raise exception 'wrong_date'; end if;
  perform 1 from pwt.day_results where user_id = uid and date = p_date and status = 'inProgress' for update;
  if not found then raise exception 'not_in_progress'; end if;
  insert into pwt.official_restarts (user_id, date) values (uid, p_date) on conflict do nothing;
  if not found then raise exception 'already_restarted'; end if;
  -- El estado del combate, las peticiones de directo y la repetición cuelgan del día (on delete cascade).
  delete from pwt.day_results where user_id = uid and date = p_date;
end $$;

revoke all on function pwt.restart_official(date) from public, anon, authenticated;
grant execute on function pwt.restart_official(date) to authenticated;
