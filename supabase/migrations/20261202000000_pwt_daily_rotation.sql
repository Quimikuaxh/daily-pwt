-- Un daily por fecha: las claves, rankings y rachas siguen siendo globales (DEC-121).
create or replace function pwt.daily_mode_for(p_date date) returns text
language sql immutable set search_path = pwt, pg_temp
as $$
  select case when p_date < date '2026-12-16' then 'pwt'
    when ((p_date - date '2026-12-16') / 7) % 2 = 0 then 'arbol' else 'pwt' end
$$;

create or replace function pwt.set_daily_mode() returns trigger
language plpgsql set search_path = pwt, pg_temp
as $$ begin
  new.mode := pwt.daily_mode_for(new.date);
  return new;
end $$;

alter table pwt.day_results add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.day_results set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.day_results;
create trigger daily_mode before insert or update on pwt.day_results
for each row execute function pwt.set_daily_mode();

alter table pwt.battle_states add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.battle_states set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.battle_states;
create trigger daily_mode before insert or update on pwt.battle_states
for each row execute function pwt.set_daily_mode();

alter table pwt.day_difficulty add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.day_difficulty set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.day_difficulty;
create trigger daily_mode before insert or update on pwt.day_difficulty
for each row execute function pwt.set_daily_mode();

alter table pwt.replays add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.replays set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.replays;
create trigger daily_mode before insert or update on pwt.replays
for each row execute function pwt.set_daily_mode();

alter table pwt.shared_replays add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.shared_replays set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.shared_replays;
create trigger daily_mode before insert or update on pwt.shared_replays
for each row execute function pwt.set_daily_mode();

alter table pwt.live_requests add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.live_requests set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.live_requests;
create trigger daily_mode before insert or update on pwt.live_requests
for each row execute function pwt.set_daily_mode();

alter table pwt.live_endings add column if not exists mode text not null default 'pwt' check (mode in ('pwt', 'arbol'));
update pwt.live_endings set mode = pwt.daily_mode_for(date) where mode is distinct from pwt.daily_mode_for(date);
drop trigger if exists daily_mode on pwt.live_endings;
create trigger daily_mode before insert or update on pwt.live_endings
for each row execute function pwt.set_daily_mode();

create or replace function pwt.day_json(p_user uuid, p_date date) returns jsonb
language sql stable set search_path = pwt, pg_temp
as $$
  select jsonb_build_object(
    'mode', r.mode, 'date', r.date, 'challengeNumber', r.challenge_number, 'trainerId', r.trainer_id, 'variantId', r.variant_id,
    'dataVersion', r.data_version, 'status', r.status, 'startedAt', r.started_at, 'finishedAt', r.finished_at, 'turns', r.turns,
    'survivors', r.survivors, 'playerFainted', to_jsonb(r.player_fainted), 'rivalFainted', r.rival_fainted, 'endReason', r.end_reason,
    'voidReason', r.void_reason, 'imported', r.imported, 'validated', r.validated,
    'battle', case when s.user_id is null then null else jsonb_build_object(
      'seed', s.seed, 'ai', s.ai, 'leadIndex', s.lead_index, 'decisions', s.decisions,
      'checkpoint', case when jsonb_array_length(s.decisions) = 0 then null else jsonb_build_object(
        'decisions', jsonb_array_length(s.decisions), 'turn', s.turn, 'playerRemaining', s.player_remaining, 'rivalRemaining', s.rival_remaining) end) end)
  from pwt.day_results r
  left join pwt.battle_states s on s.user_id = r.user_id and s.date = r.date
  where r.user_id = p_user and r.date = p_date
$$;

create or replace function pwt.my_history() returns jsonb
language sql stable security definer set search_path = pwt, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'mode', d.mode, 'date', r.date, 'challengeNumber', d.challenge_number, 'trainerId', d.trainer_id, 'variantId', d.variant_id, 'status', d.status,
    'turns', d.turns, 'survivors', d.survivors, 'playerFainted', to_jsonb(d.player_fainted), 'sharedId', r.shared_id) order by r.date desc), '[]'::jsonb)
  from pwt.replays r join pwt.day_results d on d.user_id = r.user_id and d.date = r.date
  where r.user_id = pwt.require_user()
$$;

create or replace function pwt.player_profile(p_nickname text) returns jsonb
language plpgsql stable security definer set search_path = pwt, pg_temp
as $$
declare
  other uuid := pwt.player_of_caller(p_nickname);
  done boolean := pwt.caller_done_today();
begin
  return jsonb_build_object(
    'nickname', (select nickname from pwt.profiles where id = other),
    'days', coalesce((select jsonb_agg(pwt.day_json(r.user_id, r.date) - 'battle' order by r.date)
                      from pwt.day_results r where r.user_id = other and r.date <= pwt.madrid_today()), '[]'::jsonb),
    'points', coalesce((select jsonb_agg(jsonb_build_object('date', p.date, 'points', p.points, 'provisional', p.provisional) order by p.date)
                        from pwt.day_points('-infinity', pwt.madrid_today()) p where p.user_id = other), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object(
                           'mode', d.mode, 'date', r.date, 'challengeNumber', d.challenge_number, 'trainerId', d.trainer_id, 'variantId', d.variant_id,
                           'status', d.status, 'turns', d.turns, 'survivors', d.survivors, 'playerFainted', to_jsonb(d.player_fainted),
                           'sharedId', null, 'watchable', r.date < pwt.madrid_today() or done) order by r.date desc)
                         from pwt.replays r join pwt.day_results d on d.user_id = r.user_id and d.date = r.date
                         where r.user_id = other and r.date <= pwt.madrid_today()), '[]'::jsonb));
end $$;

