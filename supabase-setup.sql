-- CalTracker · réseau social (amis + photos de repas)
-- À coller UNE SEULE FOIS dans Supabase : SQL Editor > New query > Run.
-- Ne touche à rien d'autre : l'application reste 100 % hors ligne sans cela.

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_.]{3,20}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  a uuid not null references public.profiles(id) on delete cascade,   -- celui qui demande
  b uuid not null references public.profiles(id) on delete cascade,   -- celui qui reçoit
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  unique (a, b),
  check (a <> b)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null,
  caption text check (char_length(caption) <= 200),
  slot text check (slot in ('b','m','d','s')),
  created_at timestamptz not null default now()
);
alter table public.posts add column if not exists kcal int check (kcal is null or (kcal >= 0 and kcal <= 5000));
create index if not exists posts_user_created on public.posts (user_id, created_at desc);

create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('heart','muscle','fire')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);
alter table public.reactions enable row level security;  -- aucun accès direct : tout passe par toggle_reaction()

-- Droits d'accès aux tables (nécessaires si « Grant API access to new tables automatically » est décoché)
grant usage on schema public to authenticated;
grant select, insert, delete on public.posts to authenticated;

-- ---------- Amis ----------
create or replace function public.are_friends(u1 uuid, u2 uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships
    where status = 'accepted' and ((a = u1 and b = u2) or (a = u2 and b = u1)));
$$;

-- ---------- Sécurité par ligne (RLS) ----------
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.posts enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.are_friends(auth.uid(), id));

drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select to authenticated
  using (a = auth.uid() or b = auth.uid());

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated
  using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (user_id = auth.uid() and path like auth.uid()::text || '/%');
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (user_id = auth.uid());

-- ---------- Fonctions appelées par l'application ----------
create or replace function public.my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid();
$$;

create or replace function public.create_profile(h text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles; hh text := lower(trim(h));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if hh !~ '^[a-z0-9_.]{3,20}$' then raise exception 'bad_handle'; end if;
  if exists (select 1 from profiles where handle = hh) then raise exception 'handle_taken'; end if;
  insert into profiles (id, handle) values (auth.uid(), hh) returning * into r;
  return r;
end $$;

-- Retourne : 'sent' | 'accepted' | 'already' ; erreurs : not_found, self
create or replace function public.send_request(h text) returns text
language plpgsql security definer set search_path = public as $$
declare t uuid; f friendships;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into t from profiles where handle = lower(trim(h));
  if t is null then raise exception 'not_found'; end if;
  if t = auth.uid() then raise exception 'self'; end if;
  select * into f from friendships where (a = auth.uid() and b = t) or (a = t and b = auth.uid());
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.b = auth.uid() then update friendships set status = 'accepted' where id = f.id; return 'accepted'; end if;
    return 'already';
  end if;
  insert into friendships (a, b) values (auth.uid(), t);
  return 'sent';
end $$;

create or replace function public.respond_request(req bigint, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if accept then
    update friendships set status = 'accepted' where id = req and b = auth.uid() and status = 'pending';
  else
    delete from friendships where id = req and b = auth.uid() and status = 'pending';
  end if;
end $$;

-- Supprime un ami, une demande envoyée ou une demande reçue
create or replace function public.remove_friendship(req bigint) returns void
language sql security definer set search_path = public as $$
  delete from friendships where id = req and (a = auth.uid() or b = auth.uid());
$$;

-- kind : 'friend' | 'in' (demande reçue) | 'out' (demande envoyée)
create or replace function public.friends_list()
returns table (id bigint, user_id uuid, handle text, kind text)
language sql stable security definer set search_path = public as $$
  select f.id, p.id, p.handle,
         case when f.status = 'accepted' then 'friend' when f.b = auth.uid() then 'in' else 'out' end
  from friendships f
  join profiles p on p.id = case when f.a = auth.uid() then f.b else f.a end
  where f.a = auth.uid() or f.b = auth.uid()
  order by f.status desc, p.handle;
$$;

-- Réaction (❤️ 💪 🔥) : ajoute ou retire la mienne, uniquement sur une publication que je peux voir
create or replace function public.toggle_reaction(p uuid, k text) returns void
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select user_id into owner from posts where id = p;
  if owner is null or not (owner = auth.uid() or public.are_friends(auth.uid(), owner)) then raise exception 'not_found'; end if;
  if exists (select 1 from reactions where post_id = p and user_id = auth.uid() and kind = k) then
    delete from reactions where post_id = p and user_id = auth.uid() and kind = k;
  else
    insert into reactions (post_id, user_id, kind) values (p, auth.uid(), k);
  end if;
end $$;

-- Fil d'actualité : moi + mes amis, 30 derniers jours (avec les réactions)
drop function if exists public.feed(int);
create or replace function public.feed(lim int default 40)
returns table (id uuid, user_id uuid, handle text, path text, caption text, slot text, kcal int, created_at timestamptz,
               rh int, rm int, rf int, mine text[])
language sql stable security definer set search_path = public as $$
  select po.id, po.user_id, pr.handle, po.path, po.caption, po.slot, po.kcal, po.created_at,
    (select count(*) from reactions r where r.post_id = po.id and r.kind = 'heart')::int,
    (select count(*) from reactions r where r.post_id = po.id and r.kind = 'muscle')::int,
    (select count(*) from reactions r where r.post_id = po.id and r.kind = 'fire')::int,
    coalesce((select array_agg(r.kind) from reactions r where r.post_id = po.id and r.user_id = auth.uid()), '{}'::text[])
  from posts po join profiles pr on pr.id = po.user_id
  where po.created_at > now() - interval '30 days'
    and (po.user_id = auth.uid() or public.are_friends(auth.uid(), po.user_id))
  order by po.created_at desc
  limit least(coalesce(lim, 40), 100);
$$;

-- Suppression complète du compte (profil, amitiés, publications)
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.my_profile(), public.create_profile(text), public.send_request(text),
  public.respond_request(bigint, boolean), public.remove_friendship(bigint), public.friends_list(),
  public.feed(int), public.are_friends(uuid, uuid), public.delete_my_account(), public.toggle_reaction(uuid, text) from public, anon;
grant execute on function public.my_profile(), public.create_profile(text), public.send_request(text),
  public.respond_request(bigint, boolean), public.remove_friendship(bigint), public.friends_list(),
  public.feed(int), public.are_friends(uuid, uuid), public.delete_my_account(), public.toggle_reaction(uuid, text) to authenticated;

-- ---------- Stockage des photos (privé, 1 Mo max, JPEG) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meals', 'meals', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists meals_insert on storage.objects;
create policy meals_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'meals' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists meals_select on storage.objects;
create policy meals_select on storage.objects for select to authenticated
  using (bucket_id = 'meals' and ((storage.foldername(name))[1] = auth.uid()::text
         or public.are_friends(auth.uid(), ((storage.foldername(name))[1])::uuid)));
drop policy if exists meals_delete on storage.objects;
create policy meals_delete on storage.objects for delete to authenticated
  using (bucket_id = 'meals' and (storage.foldername(name))[1] = auth.uid()::text);

-- Recharge immédiatement la liste des fonctions de l'API (évite « not found in the schema cache »)
notify pgrst, 'reload schema';
