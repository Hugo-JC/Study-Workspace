begin;
create table public.shared_projects (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 120), content text not null default '' check (char_length(content) <= 100000),
 version integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.shared_project_members (
 project_id uuid not null references public.shared_projects(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(project_id,user_id)
);
create table public.shared_project_invitations (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.shared_projects(id) on delete cascade,
 inviter_id uuid not null references auth.users(id) on delete cascade, invitee_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check (status in ('pending','accepted','declined')),
 created_at timestamptz not null default now(), responded_at timestamptz,
 check (inviter_id <> invitee_id)
);
create unique index shared_invite_pending_unique on public.shared_project_invitations(project_id, invitee_id) where status = 'pending';
create index shared_invites_recipient on public.shared_project_invitations(invitee_id, created_at desc);
create index shared_invites_sender on public.shared_project_invitations(inviter_id, created_at desc);
create index shared_members_user on public.shared_project_members(user_id, project_id);
alter table public.shared_projects enable row level security;
alter table public.shared_project_members enable row level security;
alter table public.shared_project_invitations enable row level security;
revoke all on public.shared_projects, public.shared_project_members, public.shared_project_invitations from public, anon, authenticated;
grant select on public.shared_projects, public.shared_project_members, public.shared_project_invitations to authenticated;
create function public.shared_project_access(p_project_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.shared_projects p where p.id = p_project_id and (p.owner_id = (select auth.uid()) or exists(select 1 from public.shared_project_members m where m.project_id = p.id and m.user_id = (select auth.uid()))));
$$;
revoke all on function public.shared_project_access(uuid) from public, anon;
grant execute on function public.shared_project_access(uuid) to authenticated;
create policy shared_projects_read on public.shared_projects for select to authenticated using (public.shared_project_access(id));
create policy shared_members_read on public.shared_project_members for select to authenticated using (user_id = (select auth.uid()) or public.shared_project_access(project_id));
create policy shared_invites_read on public.shared_project_invitations for select to authenticated using (invitee_id = (select auth.uid()) or inviter_id = (select auth.uid()));
create function public.create_shared_project(p_title text) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_id uuid; v_uid uuid := auth.uid();
 begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  if p_title is null or length(trim(p_title)) < 1 or length(trim(p_title)) > 120 then raise exception 'invalid_title'; end if;
  insert into public.shared_projects(owner_id,title) values(v_uid,trim(p_title)) returning id into v_id;
  return v_id;
 end; $$;
create function public.invite_shared_project(p_project_id uuid, p_email text) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_uid uuid := auth.uid(); v_target uuid; v_invite uuid;
 begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  if not exists(select 1 from public.shared_projects where id=p_project_id and owner_id=v_uid) then raise exception 'not_authorized'; end if;
  if p_email is null or length(p_email)>254 or length(trim(p_email))<3 then raise exception 'invalid_email'; end if;
  if (select count(*) from public.shared_project_invitations where inviter_id=v_uid and created_at > now() - interval '1 hour') >= 20 then raise exception 'rate_limited'; end if;
  select id into v_target from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null limit 1;
  if v_target is null then raise exception 'user_unavailable'; end if;
  if v_target=v_uid then raise exception 'invalid_recipient'; end if;
  if exists(select 1 from public.shared_project_members where project_id=p_project_id and user_id=v_target) then raise exception 'already_member'; end if;
  insert into public.shared_project_invitations(project_id,inviter_id,invitee_id) values(p_project_id,v_uid,v_target) returning id into v_invite;
  return v_invite;
 exception when unique_violation then raise exception 'already_invited';
 end; $$;
create function public.respond_shared_invitation(p_invitation_id uuid, p_accept boolean) returns uuid language plpgsql security definer set search_path = '' as $$
 declare v_inv public.shared_project_invitations%rowtype; v_uid uuid := auth.uid();
 begin
  if v_uid is null then raise exception 'authentication_required'; end if;
  if p_accept is null then raise exception 'invalid_response'; end if;
  select * into v_inv from public.shared_project_invitations where id=p_invitation_id and invitee_id=v_uid for update;
  if not found or v_inv.status <> 'pending' then raise exception 'invitation_unavailable'; end if;
  if p_accept then insert into public.shared_project_members(project_id,user_id) values(v_inv.project_id,v_uid) on conflict do nothing; end if;
  update public.shared_project_invitations set status=case when p_accept then 'accepted' else 'declined' end, responded_at=now() where id=v_inv.id;
  return v_inv.project_id;
 end; $$;
create function public.save_shared_project(p_project_id uuid,p_content text,p_version integer) returns integer language plpgsql security definer set search_path = '' as $$
 declare v_version integer;
 begin
  if auth.uid() is null or not public.shared_project_access(p_project_id) then raise exception 'not_authorized'; end if;
  if p_content is null or length(p_content)>100000 then raise exception 'invalid_content'; end if;
  update public.shared_projects set content=p_content, version=version+1, updated_at=now() where id=p_project_id and version=p_version returning version into v_version;
  if v_version is null then raise exception 'version_conflict'; end if;
  return v_version;
 end; $$;
create function public.list_shared_invitations() returns table(id uuid,project_title text, inviter_email text, created_at timestamptz) language sql stable security definer set search_path = '' as $$
 select i.id,p.title,u.email::text,i.created_at from public.shared_project_invitations i join public.shared_projects p on p.id=i.project_id join auth.users u on u.id=i.inviter_id where i.invitee_id=auth.uid() and i.status='pending' order by i.created_at desc;
$$;
revoke all on function public.create_shared_project(text), public.invite_shared_project(uuid,text), public.respond_shared_invitation(uuid,boolean), public.save_shared_project(uuid,text,integer), public.list_shared_invitations() from public, anon;
grant execute on function public.create_shared_project(text), public.invite_shared_project(uuid,text), public.respond_shared_invitation(uuid,boolean), public.save_shared_project(uuid,text,integer), public.list_shared_invitations() to authenticated;
commit;
