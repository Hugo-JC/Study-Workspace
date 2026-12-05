-- Shared workspace v2: roles, metadata, commit messages, comments, members and realtime.
begin;

-- Metadata ------------------------------------------------------------------
alter table public.shared_projects
  add column if not exists description text not null default '' check (char_length(description) <= 500),
  add column if not exists icon text not null default '📄' check (char_length(icon) between 1 and 40),
  add column if not exists last_editor_id uuid references auth.users(id) on delete set null;
alter table public.shared_projects drop constraint if exists shared_projects_kind_check;
alter table public.shared_projects add constraint shared_projects_kind_check check (kind in ('project','notebook','page','deck'));

alter table public.shared_project_members add column if not exists role text not null default 'editor' check (role in ('editor','viewer'));
alter table public.shared_project_invitations add column if not exists role text not null default 'editor' check (role in ('editor','viewer'));
alter table public.shared_project_versions add column if not exists message text not null default '' check (char_length(message) <= 200);

-- Helpers -------------------------------------------------------------------
create or replace function public.shared_project_can_edit(p_project_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.shared_projects p where p.id = p_project_id and (p.owner_id = (select auth.uid()) or exists(select 1 from public.shared_project_members m where m.project_id = p.id and m.user_id = (select auth.uid()) and m.role = 'editor')));
$$;
revoke all on function public.shared_project_can_edit(uuid) from public, anon;
grant execute on function public.shared_project_can_edit(uuid) to authenticated;

create or replace function public.shared_display_name(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
 select coalesce(nullif(u.raw_user_meta_data->>'display_name',''), split_part(u.email::text,'@',1), 'Colaborador') from auth.users u where u.id = p_user;
$$;
revoke all on function public.shared_display_name(uuid) from public, anon, authenticated;

-- Version trigger now stores the commit message and the last editor ----------
create or replace function public.record_shared_project_version() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shared_project_versions(project_id,version,content,author_id,created_at,message)
  values(new.id,new.version,new.content,auth.uid(),new.updated_at,left(coalesce(nullif(current_setting('app.version_message', true),''), ''),200));
  return new;
end; $$;
revoke all on function public.record_shared_project_version() from public, anon, authenticated;

-- Saving (viewers can no longer save) ----------------------------------------
create or replace function public.save_shared_project(p_project_id uuid,p_content text,p_version integer) returns integer language plpgsql security definer set search_path = '' as $$
 declare v_version integer;
 begin
  if auth.uid() is null or not public.shared_project_can_edit(p_project_id) then raise exception 'not_authorized'; end if;
  if p_content is null or length(p_content)>100000 then raise exception 'invalid_content'; end if;
  update public.shared_projects set content=p_content, version=version+1, updated_at=now(), last_editor_id=auth.uid() where id=p_project_id and version=p_version returning version into v_version;
  if v_version is null then raise exception 'version_conflict'; end if;
  return v_version;
 end; $$;

create or replace function public.save_shared_project_v2(p_project_id uuid,p_content text,p_version integer,p_message text) returns integer language plpgsql security definer set search_path = '' as $$
 begin
  if p_message is not null and length(p_message) > 200 then raise exception 'invalid_message'; end if;
  perform set_config('app.version_message', coalesce(trim(p_message),''), true);
  return public.save_shared_project(p_project_id, p_content, p_version);
 end; $$;

-- Creating copies of notebooks, pages and decks ------------------------------
create or replace function public.create_shared_item(p_title text,p_content text,p_kind text,p_icon text,p_description text) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_id uuid;
 begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if p_title is null or length(trim(p_title)) < 1 or length(trim(p_title)) > 120 then raise exception 'invalid_title'; end if;
  if p_content is null or length(p_content) > 100000 then raise exception 'invalid_content'; end if;
  if p_kind not in ('project','notebook','page','deck') then raise exception 'invalid_kind'; end if;
  perform set_config('app.version_message', 'Versão inicial', true);
  insert into public.shared_projects(owner_id,title,content,kind,icon,description,last_editor_id)
  values(auth.uid(),trim(p_title),p_content,p_kind,coalesce(nullif(left(trim(p_icon),40),''),'📄'),left(coalesce(trim(p_description),''),500),auth.uid())
  returning id into v_id;
  return v_id;
 end; $$;

create or replace function public.update_shared_project_meta(p_project_id uuid,p_title text,p_description text,p_icon text) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null or not public.shared_project_can_edit(p_project_id) then raise exception 'not_authorized'; end if;
  if p_title is null or length(trim(p_title)) < 1 or length(trim(p_title)) > 120 then raise exception 'invalid_title'; end if;
  update public.shared_projects set title=trim(p_title), description=left(coalesce(trim(p_description),''),500), icon=coalesce(nullif(left(trim(p_icon),40),''),icon), updated_at=now() where id=p_project_id;
 end; $$;

create or replace function public.delete_shared_project(p_project_id uuid) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  delete from public.shared_projects where id=p_project_id and owner_id=auth.uid();
  if not found then raise exception 'not_authorized'; end if;
 end; $$;

create or replace function public.leave_shared_project(p_project_id uuid) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  delete from public.shared_project_members where project_id=p_project_id and user_id=auth.uid();
  if not found then raise exception 'not_authorized'; end if;
 end; $$;

-- Members ---------------------------------------------------------------------
create or replace function public.list_shared_project_members(p_project_id uuid) returns table(user_id uuid,name text,email text,role text,is_owner boolean,joined_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
 #variable_conflict use_column
 begin
  if auth.uid() is null or not public.shared_project_access(p_project_id) then raise exception 'not_authorized'; end if;
  return query
   select p.owner_id, public.shared_display_name(p.owner_id), u.email::text, 'owner'::text, true, p.created_at
   from public.shared_projects p join auth.users u on u.id=p.owner_id where p.id=p_project_id
   union all
   select m.user_id, public.shared_display_name(m.user_id), u.email::text, m.role, false, m.created_at
   from public.shared_project_members m join auth.users u on u.id=m.user_id where m.project_id=p_project_id
   order by 5 desc, 6 asc;
 end; $$;

create or replace function public.list_shared_project_pending(p_project_id uuid) returns table(id uuid,email text,role text,created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
 #variable_conflict use_column
 begin
  if auth.uid() is null or not exists(select 1 from public.shared_projects where id=p_project_id and owner_id=auth.uid()) then raise exception 'not_authorized'; end if;
  return query select i.id, u.email::text, i.role, i.created_at from public.shared_project_invitations i join auth.users u on u.id=i.invitee_id where i.project_id=p_project_id and i.status='pending' order by i.created_at desc;
 end; $$;

create or replace function public.cancel_shared_invitation(p_invitation_id uuid) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  delete from public.shared_project_invitations where id=p_invitation_id and inviter_id=auth.uid() and status='pending';
  if not found then raise exception 'invitation_unavailable'; end if;
 end; $$;

create or replace function public.set_shared_member_role(p_project_id uuid,p_user_id uuid,p_role text) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null or not exists(select 1 from public.shared_projects where id=p_project_id and owner_id=auth.uid()) then raise exception 'not_authorized'; end if;
  if p_role not in ('editor','viewer') then raise exception 'invalid_role'; end if;
  update public.shared_project_members set role=p_role where project_id=p_project_id and user_id=p_user_id;
  if not found then raise exception 'not_found'; end if;
 end; $$;

create or replace function public.remove_shared_member(p_project_id uuid,p_user_id uuid) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null or not exists(select 1 from public.shared_projects where id=p_project_id and owner_id=auth.uid()) then raise exception 'not_authorized'; end if;
  delete from public.shared_project_members where project_id=p_project_id and user_id=p_user_id;
  if not found then raise exception 'not_found'; end if;
 end; $$;

create or replace function public.invite_shared_project_v2(p_project_id uuid, p_email text, p_role text) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_invite uuid;
 begin
  if p_role not in ('editor','viewer') then raise exception 'invalid_role'; end if;
  v_invite := public.invite_shared_project(p_project_id, p_email);
  update public.shared_project_invitations set role=p_role where id=v_invite;
  return v_invite;
 end; $$;

create or replace function public.respond_shared_invitation(p_invitation_id uuid, p_accept boolean) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_inv public.shared_project_invitations%rowtype; v_uid uuid := auth.uid();
 begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  if p_accept is null then raise exception 'invalid_response'; end if;
  select * into v_inv from public.shared_project_invitations where id=p_invitation_id and invitee_id=v_uid for update;
  if not found or v_inv.status <> 'pending' then raise exception 'invitation_unavailable'; end if;
  if p_accept then insert into public.shared_project_members(project_id,user_id,role) values(v_inv.project_id,v_uid,v_inv.role) on conflict (project_id,user_id) do update set role=excluded.role; end if;
  update public.shared_project_invitations set status=case when p_accept then 'accepted' else 'declined' end, responded_at=now() where id=v_inv.id;
  return v_inv.project_id;
 end; $$;

drop function if exists public.list_shared_invitations();
create function public.list_shared_invitations() returns table(id uuid,project_title text, inviter_email text, created_at timestamptz, inviter_name text, role text, project_icon text, kind text) language sql stable security definer set search_path = '' as $$
 select i.id,p.title,u.email::text,i.created_at,public.shared_display_name(i.inviter_id),i.role,p.icon,p.kind from public.shared_project_invitations i join public.shared_projects p on p.id=i.project_id join auth.users u on u.id=i.inviter_id where i.invitee_id=auth.uid() and i.status='pending' order by i.created_at desc;
$$;

-- Comments --------------------------------------------------------------------
create table if not exists public.shared_project_comments (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.shared_projects(id) on delete cascade,
 author_id uuid references auth.users(id) on delete set null,
 body text not null check (char_length(body) between 1 and 2000),
 quote text not null default '' check (char_length(quote) <= 300),
 resolved boolean not null default false,
 created_at timestamptz not null default now()
);
create index if not exists shared_comments_project on public.shared_project_comments(project_id, created_at desc);
alter table public.shared_project_comments enable row level security;
revoke all on public.shared_project_comments from public, anon, authenticated;
grant select on public.shared_project_comments to authenticated;
drop policy if exists shared_comments_read on public.shared_project_comments;
create policy shared_comments_read on public.shared_project_comments for select to authenticated using (public.shared_project_access(project_id));

-- Listing ---------------------------------------------------------------------
create or replace function public.list_shared_projects() returns table(id uuid,title text,description text,icon text,content text,version integer,owner_id uuid,owner_name text,updated_at timestamptz,created_at timestamptz,kind text,role text,last_editor_id uuid,last_editor_name text,member_count integer,open_comments integer) language sql stable security definer set search_path = '' as $$
 select p.id,p.title,p.description,p.icon,p.content,p.version,p.owner_id,public.shared_display_name(p.owner_id),p.updated_at,p.created_at,p.kind,
  case when p.owner_id=auth.uid() then 'owner' else coalesce((select m.role from public.shared_project_members m where m.project_id=p.id and m.user_id=auth.uid()),'viewer') end,
  p.last_editor_id, case when p.last_editor_id is null then null else public.shared_display_name(p.last_editor_id) end,
  (select count(*)::int + 1 from public.shared_project_members m where m.project_id=p.id),
  (select count(*)::int from public.shared_project_comments c where c.project_id=p.id and not c.resolved)
 from public.shared_projects p
 where auth.uid() is not null and (p.owner_id=auth.uid() or exists(select 1 from public.shared_project_members m where m.project_id=p.id and m.user_id=auth.uid()))
 order by p.updated_at desc;
$$;

drop function if exists public.list_shared_project_versions(uuid);
create function public.list_shared_project_versions(p_project_id uuid) returns table(version integer,content text,author_name text,created_at timestamptz,author_id uuid,message text) language plpgsql stable security definer set search_path = '' as $$
 #variable_conflict use_column
 begin
  if auth.uid() is null or not public.shared_project_access(p_project_id) then raise exception 'not_authorized'; end if;
  return query select v.version,v.content,coalesce(public.shared_display_name(v.author_id),'Autor não registado'),v.created_at,v.author_id,v.message from public.shared_project_versions v where v.project_id=p_project_id order by v.version desc limit 200;
 end; $$;

create or replace function public.list_shared_comments(p_project_id uuid) returns table(id uuid,author_id uuid,author_name text,body text,quote text,resolved boolean,created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
 #variable_conflict use_column
 begin
  if auth.uid() is null or not public.shared_project_access(p_project_id) then raise exception 'not_authorized'; end if;
  return query select c.id,c.author_id,coalesce(public.shared_display_name(c.author_id),'Colaborador'),c.body,c.quote,c.resolved,c.created_at from public.shared_project_comments c where c.project_id=p_project_id order by c.created_at asc limit 300;
 end; $$;

create or replace function public.add_shared_comment(p_project_id uuid,p_body text,p_quote text) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_id uuid;
 begin
  if auth.uid() is null or not public.shared_project_access(p_project_id) then raise exception 'not_authorized'; end if;
  if p_body is null or length(trim(p_body)) < 1 or length(p_body) > 2000 then raise exception 'invalid_content'; end if;
  if (select count(*) from public.shared_project_comments where author_id=auth.uid() and created_at > now() - interval '1 minute') >= 20 then raise exception 'rate_limited'; end if;
  insert into public.shared_project_comments(project_id,author_id,body,quote) values(p_project_id,auth.uid(),trim(p_body),left(coalesce(p_quote,''),300)) returning id into v_id;
  return v_id;
 end; $$;

create or replace function public.resolve_shared_comment(p_comment_id uuid,p_resolved boolean) returns void language plpgsql security definer set search_path = '' as $$
 declare v_project uuid;
 begin
  select project_id into v_project from public.shared_project_comments where id=p_comment_id;
  if v_project is null or auth.uid() is null or not public.shared_project_access(v_project) then raise exception 'not_authorized'; end if;
  update public.shared_project_comments set resolved=coalesce(p_resolved,false) where id=p_comment_id;
 end; $$;

create or replace function public.delete_shared_comment(p_comment_id uuid) returns void language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  delete from public.shared_project_comments c where c.id=p_comment_id and (c.author_id=auth.uid() or exists(select 1 from public.shared_projects p where p.id=c.project_id and p.owner_id=auth.uid()));
  if not found then raise exception 'not_authorized'; end if;
 end; $$;

-- Grants ----------------------------------------------------------------------
revoke all on function public.save_shared_project_v2(uuid,text,integer,text), public.create_shared_item(text,text,text,text,text), public.update_shared_project_meta(uuid,text,text,text), public.delete_shared_project(uuid), public.leave_shared_project(uuid), public.list_shared_project_members(uuid), public.list_shared_project_pending(uuid), public.cancel_shared_invitation(uuid), public.set_shared_member_role(uuid,uuid,text), public.remove_shared_member(uuid,uuid), public.invite_shared_project_v2(uuid,text,text), public.list_shared_invitations(), public.list_shared_projects(), public.list_shared_project_versions(uuid), public.list_shared_comments(uuid), public.add_shared_comment(uuid,text,text), public.resolve_shared_comment(uuid,boolean), public.delete_shared_comment(uuid) from public, anon;
grant execute on function public.save_shared_project_v2(uuid,text,integer,text), public.create_shared_item(text,text,text,text,text), public.update_shared_project_meta(uuid,text,text,text), public.delete_shared_project(uuid), public.leave_shared_project(uuid), public.list_shared_project_members(uuid), public.list_shared_project_pending(uuid), public.cancel_shared_invitation(uuid), public.set_shared_member_role(uuid,uuid,text), public.remove_shared_member(uuid,uuid), public.invite_shared_project_v2(uuid,text,text), public.list_shared_invitations(), public.list_shared_projects(), public.list_shared_project_versions(uuid), public.list_shared_comments(uuid), public.add_shared_comment(uuid,text,text), public.resolve_shared_comment(uuid,boolean), public.delete_shared_comment(uuid) to authenticated;

-- Realtime: live "new change" notices ----------------------------------------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.shared_projects; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.shared_project_comments; exception when duplicate_object then null; end;
  end if;
end $$;

commit;
