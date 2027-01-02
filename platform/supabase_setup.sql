-- =====================================================================
--  Pallavi School Learning Platform — Supabase database setup
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  Safe to run again: it updates the setup without deleting data.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- tables ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('admin','teacher','student','parent')),
  username    text not null unique,
  section     text,
  sections    text[] not null default '{}',
  children    uuid[] not null default '{}',
  disabled    boolean not null default false,
  pub         jsonb not null default '{}'::jsonb,   -- public summary: XP, rank, medals
  data        jsonb not null default '{}'::jsonb,   -- everything else the app keeps
  updated_at  timestamptz not null default now()
);

create table if not exists public.records (
  id          text primary key,
  kind        text not null check (kind in ('asg','ann','evt','exam','mark','att','thr','doubt')),
  section     text,
  student_id  uuid,
  parent_id   uuid,
  teacher_id  uuid,
  to_roles    text[] not null default '{}',
  published   boolean not null default false,
  data        jsonb not null default '{}'::jsonb,
  created_by  uuid default auth.uid(),
  updated_at  timestamptz not null default now()
);
create index if not exists records_kind_section on public.records(kind, section);
create index if not exists records_student on public.records(student_id);

create table if not exists public.kv (
  key         text primary key,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

create table if not exists public.secrets (       -- first-time passwords for printing slips
  user_id     uuid primary key references auth.users(id) on delete cascade,
  init_pass   text
);

-- ---------- helper functions (who is asking?) ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and not disabled $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'admin' from profiles where id = auth.uid() and not disabled), false) $$;

create or replace function public.my_children() returns uuid[]
language sql stable security definer set search_path = public as
$$ select coalesce((select children from profiles where id = auth.uid() and role = 'parent' and not disabled), '{}') $$;

-- sections this person belongs to: a teacher's sections, a student's section, a parent's children's sections
create or replace function public.my_sections() returns text[]
language sql stable security definer set search_path = public as
$$ select coalesce(
     (select case p.role
        when 'teacher' then p.sections
        when 'student' then array[p.section]
        when 'parent'  then (select coalesce(array_agg(distinct c.section), '{}') from profiles c where c.id = any(p.children))
        else '{}' end
      from profiles p where p.id = auth.uid() and not p.disabled), '{}') $$;

-- can the caller manage this account? admins: anyone; teachers: their students and those students' parents
create or replace function public.can_manage(target uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_admin() or (
     public.my_role() = 'teacher' and exists (
       select 1 from profiles t where t.id = target and (
         (t.role = 'student' and t.section = any(public.my_sections()))
         or (t.role = 'parent' and exists (select 1 from profiles c where c.id = any(t.children) and c.section = any(public.my_sections())))))) $$;

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.records  enable row level security;
alter table public.kv       enable row level security;
alter table public.secrets  enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_admin() or public.can_manage(id) or id = any(public.my_children()));

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((id = auth.uid() and public.my_role() is not null) or public.can_manage(id))
  with check ((id = auth.uid() and public.my_role() is not null) or public.can_manage(id));
-- no insert/delete policy: accounts are created and removed only through the functions below

-- school-wide settings, home page, CBSE slides: anyone may read, only the admin may change
drop policy if exists kv_read on public.kv;
create policy kv_read on public.kv for select to anon, authenticated using (true);
drop policy if exists kv_write on public.kv;
create policy kv_write on public.kv for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists secrets_all on public.secrets;
create policy secrets_all on public.secrets for all to authenticated
  using (public.can_manage(user_id)) with check (public.can_manage(user_id));

-- records: who may READ (a switched-off account has no role, so it reads nothing)
drop policy if exists records_read on public.records;
create policy records_read on public.records for select to authenticated using (
  public.is_admin()
  or (public.my_role() is not null and (
  kind = 'doubt'
  or (kind in ('asg','evt','exam') and (section = 'ALL' or section = any(public.my_sections())))
  or (kind = 'ann' and (created_by = auth.uid()
        or ((section = 'ALL' or section = any(public.my_sections())) and public.my_role() = any(to_roles))))
  or (kind in ('att','mark') and (
        (public.my_role() = 'teacher' and section = any(public.my_sections()))
        or ((student_id = auth.uid() or student_id = any(public.my_children())) and (kind = 'att' or published))))
  or (kind = 'thr' and (parent_id = auth.uid() or teacher_id = auth.uid()))))
);

-- records: who may WRITE (add, change, remove)
create or replace function public.can_write_record(k text, sec text, sid uuid, pid uuid, tid uuid, creator uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_admin()
   or (public.my_role() = 'teacher' and k in ('asg','ann','evt','exam','mark','att') and sec = any(public.my_sections()))
   or (k = 'doubt' and public.my_role() is not null)
   or (k = 'thr' and public.my_role() is not null and (tid = auth.uid() or (pid = auth.uid() and sid = any(public.my_children())))) $$;

drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert to authenticated
  with check (public.can_write_record(kind, section, student_id, parent_id, teacher_id, created_by));
drop policy if exists records_update on public.records;
create policy records_update on public.records for update to authenticated
  using (public.can_write_record(kind, section, student_id, parent_id, teacher_id, created_by))
  with check (public.can_write_record(kind, section, student_id, parent_id, teacher_id, created_by));
drop policy if exists records_delete on public.records;
create policy records_delete on public.records for delete to authenticated using (
  public.is_admin()
  or (public.my_role() = 'teacher' and (kind in ('asg','ann','evt','exam','mark','att','doubt')) and (kind = 'doubt' or section = any(public.my_sections())))
  or (kind = 'doubt' and created_by = auth.uid() and public.my_role() is not null));

-- ---------- protect key profile fields ----------
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_admin() then return new; end if;
  -- nobody but the admin changes a role, username, a teacher's sections or a parent's children
  new.role := old.role; new.username := old.username; new.sections := old.sections; new.children := old.children;
  if old.id = auth.uid() then
    new.section := old.section; new.disabled := old.disabled;           -- you can't move or re-enable yourself
  elsif public.my_role() = 'teacher' and old.role = 'student' and not (new.section = any(public.my_sections())) then
    raise exception 'A teacher can only move a student between their own sections';
  end if;
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles for each row execute function public.protect_profile();

create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists touch_records on public.records;
create trigger touch_records before update on public.records for each row execute function public.touch();

-- ---------- accounts ----------
create or replace function public.login_email(p_username text) returns text
language sql immutable as $$ select lower(trim(p_username)) || '@pallavi.cipheracademy.app' $$;

create or replace function public._make_login(p_id uuid, p_username text, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
declare em text := public.login_email(p_username);
begin
  if length(coalesce(p_password,'')) < 6 then raise exception 'Password must be at least 6 characters'; end if;
  if exists (select 1 from auth.users where email = em) then raise exception 'That username is already taken'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', em,
          extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
end $$;

-- first administrator: works only while the school has no administrator
create or replace function public.bootstrap_admin(p_id uuid, p_username text, p_password text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where role = 'admin') then raise exception 'This school is already set up'; end if;
  perform public._make_login(p_id, p_username, p_password);
  insert into profiles (id, role, username, data) values (p_id, 'admin', lower(trim(p_username)), coalesce(p_data,'{}'));
end $$;

create or replace function public.create_member(p_id uuid, p_username text, p_password text, p_role text,
       p_section text, p_sections text[], p_children uuid[], p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_role not in ('teacher','student','parent','admin') then raise exception 'Unknown role'; end if;
  if not public.is_admin() then
    if public.my_role() is distinct from 'teacher' then raise exception 'Not allowed'; end if;
    if p_role = 'student' and not coalesce(p_section = any(public.my_sections()), false) then raise exception 'Teachers can only add students to their own sections'; end if;
    if p_role = 'parent' and coalesce(cardinality(p_children), 0) = 0 then raise exception 'Choose at least one child for this parent'; end if;
    if p_role = 'parent' and exists (select 1 from unnest(coalesce(p_children,'{}')) c
          where not exists (select 1 from profiles s where s.id = c and s.section = any(public.my_sections()))) then
      raise exception 'Teachers can only add parents of their own students'; end if;
    if p_role in ('teacher','admin') then raise exception 'Only the administrator can add staff'; end if;
  end if;
  perform public._make_login(p_id, p_username, p_password);
  insert into profiles (id, role, username, section, sections, children, data)
  values (p_id, p_role, lower(trim(p_username)), p_section, coalesce(p_sections,'{}'), coalesce(p_children,'{}'), coalesce(p_data,'{}'));
  insert into secrets (user_id, init_pass) values (p_id, p_password);
end $$;

create or replace function public.set_member_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if not public.can_manage(p_id) then raise exception 'Not allowed'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'Password must be at least 6 characters'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_id;
  insert into secrets (user_id, init_pass) values (p_id, p_password)
    on conflict (user_id) do update set init_pass = excluded.init_pass;
end $$;

create or replace function public.rename_member(p_id uuid, p_username text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare em text := public.login_email(p_username);
begin
  if not public.is_admin() then raise exception 'Only the administrator can change usernames'; end if;
  if exists (select 1 from auth.users where email = em and id <> p_id) then raise exception 'That username is already taken'; end if;
  update auth.users set email = em, updated_at = now() where id = p_id;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', em) where user_id = p_id;
  update profiles set username = lower(trim(p_username)) where id = p_id;
end $$;

create or replace function public.delete_member(p_id uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if p_id = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  if not public.can_manage(p_id) then raise exception 'Not allowed'; end if;
  if (select role from profiles where id = p_id) = 'admin' and (select count(*) from profiles where role = 'admin') <= 1 then
    raise exception 'The school needs at least one administrator'; end if;
  delete from auth.users where id = p_id;     -- removes the profile and secrets too
end $$;

-- the person who just changed their own password no longer needs a printed first-time password
create or replace function public.clear_my_init_pass() returns void
language sql security definer set search_path = public as $$ delete from secrets where user_id = auth.uid() $$;

-- names and rank summaries of everyone at the school (no private data), for rankings and messages
create or replace function public.school_directory() returns table
  (id uuid, role text, name text, section text, sections text[], subject text, username text, disabled boolean, pub jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, p.role, p.data->>'name', p.section, p.sections, p.data->>'subject',
         case when public.my_role() in ('admin','teacher') then p.username end, p.disabled,
         case when p.role = 'student' then p.pub else '{}'::jsonb end
  from profiles p where public.my_role() is not null $$;

-- class average and highest for published exams, for students and parents. Never sends anyone's marks,
-- and leaves out exams where fewer than 5 students have marks (too easy to work out who got what)
create or replace function public.exam_stats() returns table (exam_id text, average numeric, highest numeric)
language sql stable security definer set search_path = public as $$
  with per_student as (
    select e.id, round(sum((m.data->>(s->>'n'))::numeric) / nullif(sum((s->>'max')::numeric), 0) * 100, 1) as p
    from records e
    join records m on m.kind = 'mark' and m.id = 'mk:' || e.id || ':' || m.student_id::text
    join profiles st on st.id = m.student_id and st.role = 'student' and st.section = e.section
    cross join lateral jsonb_array_elements(case when jsonb_typeof(e.data->'subjects') = 'array' then e.data->'subjects' else '[]'::jsonb end) s
    where e.kind = 'exam' and e.published
      and (public.is_admin() or e.section = any(public.my_sections()))
      and jsonb_typeof(m.data->(s->>'n')) = 'number' and jsonb_typeof(s->'max') = 'number'
    group by e.id, m.student_id)
  select id, round(avg(p), 1), max(p) from per_student where p is not null group by id having count(*) >= 5 $$;

-- is the school set up yet? (used by the first-time setup page)
create or replace function public.school_ready() returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from profiles where role = 'admin') $$;


-- save only the profile fields that changed (so two people editing at once don't overwrite each other)
create or replace function public.patch_profile_data(p_id uuid, p_set jsonb, p_del text[]) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update profiles set data = (data - coalesce(p_del, '{}'::text[])) || coalesce(p_set, '{}'::jsonb) where id = p_id;
  if not found then raise exception 'Not allowed to change this profile'; end if;
end $$;

-- ---------- permissions ----------
revoke all on function public._make_login(uuid, text, text) from public, anon, authenticated;
-- account functions are for signed-in people only (Postgres lets everyone run new functions unless told otherwise)
revoke all on function public.create_member(uuid, text, text, text, text, text[], uuid[], jsonb) from public, anon;
revoke all on function public.set_member_password(uuid, text) from public, anon;
revoke all on function public.rename_member(uuid, text) from public, anon;
revoke all on function public.delete_member(uuid) from public, anon;
revoke all on function public.clear_my_init_pass() from public, anon;
revoke all on function public.school_directory() from public, anon;
revoke all on function public.exam_stats() from public, anon;
revoke all on function public.patch_profile_data(uuid, jsonb, text[]) from public, anon;
grant execute on function public.bootstrap_admin(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.school_ready() to anon, authenticated;
grant execute on function public.create_member(uuid, text, text, text, text, text[], uuid[], jsonb) to authenticated;
grant execute on function public.set_member_password(uuid, text) to authenticated;
grant execute on function public.rename_member(uuid, text) to authenticated;
grant execute on function public.delete_member(uuid) to authenticated;
grant execute on function public.clear_my_init_pass() to authenticated;
grant execute on function public.school_directory() to authenticated;
grant execute on function public.exam_stats() to authenticated;
grant execute on function public.patch_profile_data(uuid, jsonb, text[]) to authenticated;
grant select on public.kv to anon;
grant select, insert, update, delete on public.kv, public.records to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.secrets to authenticated;

-- tell Supabase's API to pick up the new functions straight away
notify pgrst, 'reload schema';
