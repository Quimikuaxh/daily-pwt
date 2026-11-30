-- Daily PWT · Acceso beta por cuenta (Jose, 30/11/2026; ARBOL-BATALLA §2.1).
-- Excepción de lectura directa al contrato RPC del esquema pwt: el cliente consulta únicamente sus modos, con RLS.
-- Las concesiones y retiradas se hacen con SQL administrativo, nunca desde el cliente. Reaplicable sin perder concesiones.

create table if not exists pwt.pwt_beta_access (
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('arbol')),
  granted_at timestamptz not null default now(),
  note text,
  primary key (user_id, mode)
);

comment on table pwt.pwt_beta_access is 'Acceso beta concedido por administración; cada cuenta solo puede leer sus modos.';
comment on column pwt.pwt_beta_access.note is 'Nota administrativa; no se expone al cliente.';

alter table pwt.pwt_beta_access enable row level security;
drop policy if exists beta_access_own on pwt.pwt_beta_access;
create policy beta_access_own on pwt.pwt_beta_access for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table pwt.pwt_beta_access from public, anon, authenticated;
-- Solo el modo: ni las notas de administración ni permisos de escritura salen por la API pública.
grant select (mode) on pwt.pwt_beta_access to authenticated;
