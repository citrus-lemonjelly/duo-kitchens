-- Duo Kitchens: database, security rules, realtime and photo storage.
-- Paste the whole file into Supabase → SQL Editor → Run. Safe to run again after changes.
--
-- Model: a "kitchen" is two people. Each person signs in with their own email and password,
-- and holds slot 'a' or 'b'. The game itself (names, whose turn, the sealed envelope) is one
-- jsonb document per kitchen, updated with a version check so two phones can't overwrite each other.
-- Finished dinners are rows in passport_entries; plate photos live in the private 'photos' bucket
-- under <kitchen id>/.

-- ---------- Tables ----------

create table if not exists public.kitchens (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.kitchen_members (
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade, -- one kitchen per person
  slot text not null check (slot in ('a', 'b')),
  joined_at timestamptz not null default now(),
  primary key (kitchen_id, user_id),
  unique (kitchen_id, slot)
);

create table if not exists public.kitchen_state (
  kitchen_id uuid primary key references public.kitchens (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 64000),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.passport_entries (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  cuisine text not null check (char_length(cuisine) between 1 and 40),
  recipe text not null default '' check (char_length(recipe) <= 160),
  chef text not null check (chef in ('a', 'b')),
  picker text not null check (picker in ('a', 'b')),
  cooked_at timestamptz not null default now(),
  wild boolean not null default false,
  lifeline text check (lifeline is null or char_length(lifeline) <= 40),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists passport_entries_kitchen_idx on public.passport_entries (kitchen_id, cooked_at desc);
-- 0.5.0: the recipe is kept so a dinner can be cooked again, and the picker reviews it.
alter table public.passport_entries add column if not exists link text not null default '' check (char_length(link) <= 600);
alter table public.passport_entries add column if not exists card jsonb check (card is null or (jsonb_typeof(card) = 'object' and pg_column_size(card) < 64000));
alter table public.passport_entries add column if not exists rating smallint check (rating is null or rating between 1 and 5);
alter table public.passport_entries add column if not exists note text not null default '' check (char_length(note) <= 200);

-- 0.6.0: recipes saved to the book to try some day, before they've been cooked.
create table if not exists public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  cuisine text not null check (char_length(cuisine) between 1 and 40),
  recipe text not null check (char_length(recipe) between 1 and 160),
  link text not null default '' check (char_length(link) <= 600),
  card jsonb check (card is null or (jsonb_typeof(card) = 'object' and pg_column_size(card) < 64000)),
  note text not null default '' check (char_length(note) <= 200),
  added_by text not null check (added_by in ('a', 'b')),
  created_at timestamptz not null default now()
);
create index if not exists saved_recipes_kitchen_idx on public.saved_recipes (kitchen_id, created_at desc);

-- 0.7.0: the shared grocery list. Recipes on it (with their ingredients and how many you're
-- cooking for), items you add yourself, pantry staples, and marks on list lines ("got" it,
-- "have" it already, "need" a staple you've run out of).
create table if not exists public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  kind text not null check (kind in ('recipe', 'extra', 'staple', 'got', 'have', 'need')),
  text text not null check (char_length(text) between 1 and 240),
  cuisine text not null default '' check (char_length(cuisine) <= 40),
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array' and pg_column_size(ingredients) < 32000),
  makes int check (makes is null or makes between 1 and 50),
  servings int not null default 2 check (servings between 1 and 50),
  done boolean not null default false,
  added_by text not null check (added_by in ('a', 'b')),
  created_at timestamptz not null default now()
);
create index if not exists grocery_items_kitchen_idx on public.grocery_items (kitchen_id, created_at);
-- A line is ticked (or a staple added) once, however many times both phones tap it.
create unique index if not exists grocery_items_mark_idx on public.grocery_items (kitchen_id, kind, lower(text))
  where kind in ('staple', 'got', 'have', 'need');

-- 0.8.0: weeknight dinners planned ahead on the calendar, by either of you. One dinner a night;
-- weekends stay envelope nights (the app checks; the check here keeps Saturday and Sunday free too).
create table if not exists public.planned_dinners (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  day date not null check (extract(isodow from day) between 1 and 5),
  cuisine text not null default '' check (char_length(cuisine) <= 40),
  recipe text not null check (char_length(recipe) between 1 and 160),
  link text not null default '' check (char_length(link) <= 600),
  card jsonb check (card is null or (jsonb_typeof(card) = 'object' and pg_column_size(card) < 64000)),
  cook text not null check (cook in ('a', 'b', 'both')),
  note text not null default '' check (char_length(note) <= 200),
  added_by text not null check (added_by in ('a', 'b')),
  created_at timestamptz not null default now(),
  unique (kitchen_id, day)
);

-- One row per phone/browser that turned on notifications.
create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
-- 0.5.0: weekly reminders go out on the phone's own clock, and can be turned off per phone.
alter table public.push_subscriptions add column if not exists tz text check (tz is null or char_length(tz) <= 64);
alter table public.push_subscriptions add column if not exists reminders boolean not null default true;

-- ---------- Helpers ----------

-- True when the signed-in person belongs to kitchen k. Security definer so policies can call it
-- without recursing into kitchen_members' own policy.
create or replace function public.is_member(k uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.kitchen_members m
    where m.kitchen_id = k and m.user_id = auth.uid()
  );
$$;

-- Storage paths are text; a bad folder name should fail the policy, not error.
create or replace function public.try_uuid(t text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return t::uuid;
exception when others then
  return null;
end;
$$;

-- ---------- Row-level security ----------

alter table public.kitchens enable row level security;
alter table public.kitchen_members enable row level security;
alter table public.kitchen_state enable row level security;
alter table public.passport_entries enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.grocery_items enable row level security;
alter table public.planned_dinners enable row level security;

drop policy if exists "members read kitchen" on public.kitchens;
create policy "members read kitchen" on public.kitchens
  for select to authenticated using (public.is_member(id));

drop policy if exists "members read members" on public.kitchen_members;
create policy "members read members" on public.kitchen_members
  for select to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members read state" on public.kitchen_state;
create policy "members read state" on public.kitchen_state
  for select to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members update state" on public.kitchen_state;
create policy "members update state" on public.kitchen_state
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (public.is_member(kitchen_id));

drop policy if exists "members read passport" on public.passport_entries;
create policy "members read passport" on public.passport_entries
  for select to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members add passport" on public.passport_entries;
create policy "members add passport" on public.passport_entries
  for insert to authenticated with check (public.is_member(kitchen_id));

drop policy if exists "members edit passport" on public.passport_entries;
create policy "members edit passport" on public.passport_entries
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (public.is_member(kitchen_id));

drop policy if exists "members remove passport" on public.passport_entries;
create policy "members remove passport" on public.passport_entries
  for delete to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members read saved" on public.saved_recipes;
create policy "members read saved" on public.saved_recipes
  for select to authenticated using (public.is_member(kitchen_id));

-- You can only save a recipe as yourself.
drop policy if exists "members add saved" on public.saved_recipes;
create policy "members add saved" on public.saved_recipes
  for insert to authenticated with check (
    public.is_member(kitchen_id)
    and added_by = (select m.slot from public.kitchen_members m where m.kitchen_id = saved_recipes.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members edit saved" on public.saved_recipes;
create policy "members edit saved" on public.saved_recipes
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (public.is_member(kitchen_id));

drop policy if exists "members remove saved" on public.saved_recipes;
create policy "members remove saved" on public.saved_recipes
  for delete to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members read groceries" on public.grocery_items;
create policy "members read groceries" on public.grocery_items
  for select to authenticated using (public.is_member(kitchen_id));

-- You can only add to the list as yourself.
drop policy if exists "members add groceries" on public.grocery_items;
create policy "members add groceries" on public.grocery_items
  for insert to authenticated with check (
    public.is_member(kitchen_id)
    and added_by = (select m.slot from public.kitchen_members m where m.kitchen_id = grocery_items.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members edit groceries" on public.grocery_items;
create policy "members edit groceries" on public.grocery_items
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (public.is_member(kitchen_id));

drop policy if exists "members remove groceries" on public.grocery_items;
create policy "members remove groceries" on public.grocery_items
  for delete to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members read plans" on public.planned_dinners;
create policy "members read plans" on public.planned_dinners
  for select to authenticated using (public.is_member(kitchen_id));

-- You can only plan a dinner as yourself.
drop policy if exists "members add plans" on public.planned_dinners;
create policy "members add plans" on public.planned_dinners
  for insert to authenticated with check (
    public.is_member(kitchen_id)
    and added_by = (select m.slot from public.kitchen_members m where m.kitchen_id = planned_dinners.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members edit plans" on public.planned_dinners;
create policy "members edit plans" on public.planned_dinners
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (
    public.is_member(kitchen_id)
    and added_by = (select m.slot from public.kitchen_members m where m.kitchen_id = planned_dinners.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members remove plans" on public.planned_dinners;
create policy "members remove plans" on public.planned_dinners
  for delete to authenticated using (public.is_member(kitchen_id));

drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_member(kitchen_id));

-- Signed-out visitors get nothing. Kitchens and members are only created through the functions below.
revoke all on public.kitchens, public.kitchen_members, public.kitchen_state, public.passport_entries, public.push_subscriptions, public.saved_recipes, public.grocery_items, public.planned_dinners from anon;
revoke insert, update, delete on public.kitchens, public.kitchen_members from authenticated;
revoke insert, delete on public.kitchen_state from authenticated;

-- ---------- Functions the app calls ----------

-- Start a kitchen. The caller becomes slot 'a'; returns the invite code to give your partner.
create or replace function public.create_kitchen(my_name text, partner_name text, first_picker text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  k uuid;
  code text;
  rnd bytea;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  existing record;
begin
  if uid is null then
    raise exception 'not_signed_in';
  end if;

  select m.kitchen_id, kk.invite_code into existing
  from public.kitchen_members m join public.kitchens kk on kk.id = m.kitchen_id
  where m.user_id = uid;
  if found then
    return jsonb_build_object('kitchenId', existing.kitchen_id, 'inviteCode', existing.invite_code);
  end if;

  my_name := left(btrim(coalesce(my_name, '')), 24);
  partner_name := left(btrim(coalesce(partner_name, '')), 24);
  if my_name = '' or partner_name = '' then
    raise exception 'names_required';
  end if;
  if first_picker is null or first_picker not in ('a', 'b') then
    first_picker := 'a';
  end if;

  loop
    rnd := uuid_send(gen_random_uuid()); -- 16 random bytes
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, 1 + (get_byte(rnd, i) % length(alphabet)), 1);
    end loop;
    exit when not exists (select 1 from public.kitchens where invite_code = code);
  end loop;

  insert into public.kitchens (invite_code, created_by) values (code, uid) returning id into k;
  insert into public.kitchen_members (kitchen_id, user_id, slot) values (k, uid, 'a');
  insert into public.kitchen_state (kitchen_id, data) values (k, jsonb_build_object(
    'names', jsonb_build_object('a', my_name, 'b', partner_name),
    'nextPicker', first_picker,
    'lastCuisine', null,
    'customCuisines', '[]'::jsonb,
    'wildMonth', null,
    'round', null
  ));
  return jsonb_build_object('kitchenId', k, 'inviteCode', code);
end;
$$;

-- Join your partner's kitchen with their 6-character code. A kitchen holds two people.
create or replace function public.join_kitchen(invite text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  k uuid;
  clean text;
  taken int;
  existing record;
begin
  if uid is null then
    raise exception 'not_signed_in';
  end if;

  select m.kitchen_id, kk.invite_code into existing
  from public.kitchen_members m join public.kitchens kk on kk.id = m.kitchen_id
  where m.user_id = uid;
  if found then
    return jsonb_build_object('kitchenId', existing.kitchen_id, 'inviteCode', existing.invite_code);
  end if;

  clean := upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g'));
  select id into k from public.kitchens where invite_code = clean for update;
  if k is null then
    raise exception 'bad_code';
  end if;

  select count(*) into taken from public.kitchen_members where kitchen_id = k;
  if taken >= 2 then
    raise exception 'kitchen_full';
  end if;

  insert into public.kitchen_members (kitchen_id, user_id, slot)
  values (k, uid, case when exists (
    select 1 from public.kitchen_members where kitchen_id = k and slot = 'a'
  ) then 'b' else 'a' end);
  return jsonb_build_object('kitchenId', k, 'inviteCode', clean);
end;
$$;

-- Close out dinner: save the new game state and stamp the passport in one step,
-- so a dropped connection can't do one without the other.
create or replace function public.finish_round(k uuid, expected_version int, next_data jsonb, entry jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  eid uuid;
begin
  if not public.is_member(k) then
    raise exception 'not_member';
  end if;
  if pg_column_size(next_data) >= 64000 then
    raise exception 'too_big';
  end if;

  update public.kitchen_state
  set data = next_data, version = version + 1, updated_at = now()
  where kitchen_id = k and version = expected_version;
  if not found then
    raise exception 'version_conflict';
  end if;

  insert into public.passport_entries (kitchen_id, cuisine, recipe, chef, picker, wild, lifeline, link, card)
  values (
    k,
    left(entry ->> 'cuisine', 40),
    left(coalesce(entry ->> 'recipe', ''), 160),
    entry ->> 'chef',
    entry ->> 'picker',
    coalesce((entry ->> 'wild')::boolean, false),
    nullif(left(coalesce(entry ->> 'lifeline', ''), 40), ''),
    left(coalesce(entry ->> 'link', ''), 600),
    case when jsonb_typeof(entry -> 'card') = 'object' and pg_column_size(entry -> 'card') < 64000 then entry -> 'card' end
  )
  returning id into eid;

  return jsonb_build_object('id', eid, 'version', expected_version + 1);
end;
$$;

revoke execute on function public.create_kitchen(text, text, text) from public, anon;
revoke execute on function public.join_kitchen(text) from public, anon;
revoke execute on function public.finish_round(uuid, int, jsonb, jsonb) from public, anon;
grant execute on function public.create_kitchen(text, text, text) to authenticated;
grant execute on function public.join_kitchen(text) to authenticated;
grant execute on function public.finish_round(uuid, int, jsonb, jsonb) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;

-- ---------- Realtime: the other phone sees changes as they happen ----------

do $$
begin
  alter publication supabase_realtime add table public.kitchen_state;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.passport_entries;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.kitchen_members;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.saved_recipes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.grocery_items;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.planned_dinners;
exception when duplicate_object then null;
end $$;

-- ---------- Plate photos ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "duo photos read" on storage.objects;
create policy "duo photos read" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.is_member(public.try_uuid((storage.foldername(name))[1])));

drop policy if exists "duo photos add" on storage.objects;
create policy "duo photos add" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member(public.try_uuid((storage.foldername(name))[1])));

drop policy if exists "duo photos change" on storage.objects;
create policy "duo photos change" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and public.is_member(public.try_uuid((storage.foldername(name))[1])))
  with check (bucket_id = 'photos' and public.is_member(public.try_uuid((storage.foldername(name))[1])));

drop policy if exists "duo photos remove" on storage.objects;
create policy "duo photos remove" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and public.is_member(public.try_uuid((storage.foldername(name))[1])));

-- 0.9.0: course tags for the recipe book (appetizer, entrée, side, dessert, drink), one row per
-- dish. Kept apart from envelope nights: the tags live in the book only.
create table if not exists public.recipe_tags (
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  dish text not null check (char_length(dish) between 2 and 220),
  courses text[] not null default '{}'
    check (courses <@ array['appetizer', 'entree', 'side', 'dessert', 'drink']::text[] and cardinality(courses) <= 5),
  updated_by text not null check (updated_by in ('a', 'b')),
  updated_at timestamptz not null default now(),
  primary key (kitchen_id, dish)
);

alter table public.recipe_tags enable row level security;

drop policy if exists "members read tags" on public.recipe_tags;
create policy "members read tags" on public.recipe_tags
  for select to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members add tags" on public.recipe_tags;
create policy "members add tags" on public.recipe_tags
  for insert to authenticated with check (
    public.is_member(kitchen_id)
    and updated_by = (select m.slot from public.kitchen_members m where m.kitchen_id = recipe_tags.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members edit tags" on public.recipe_tags;
create policy "members edit tags" on public.recipe_tags
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (
    public.is_member(kitchen_id)
    and updated_by = (select m.slot from public.kitchen_members m where m.kitchen_id = recipe_tags.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members remove tags" on public.recipe_tags;
create policy "members remove tags" on public.recipe_tags
  for delete to authenticated using (public.is_member(kitchen_id));

revoke all on public.recipe_tags from anon;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'recipe_tags') then
    alter publication supabase_realtime add table public.recipe_tags;
  end if;
end $$;

-- 0.10.0: dinner party menus. A few dishes from the recipe book, course by course, for a night
-- with guests or a date night, and how many people it's for (what the grocery list scales to).
create table if not exists public.menus (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  day date,
  serves int not null default 4 check (serves between 1 and 50),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 20 and pg_column_size(items) < 16000),
  note text not null default '' check (char_length(note) <= 200),
  added_by text not null check (added_by in ('a', 'b')),
  created_at timestamptz not null default now()
);
create index if not exists menus_kitchen_idx on public.menus (kitchen_id, created_at desc);

alter table public.menus enable row level security;

drop policy if exists "members read menus" on public.menus;
create policy "members read menus" on public.menus
  for select to authenticated using (public.is_member(kitchen_id));

drop policy if exists "members add menus" on public.menus;
create policy "members add menus" on public.menus
  for insert to authenticated with check (
    public.is_member(kitchen_id)
    and added_by = (select m.slot from public.kitchen_members m where m.kitchen_id = menus.kitchen_id and m.user_id = auth.uid())
  );

drop policy if exists "members edit menus" on public.menus;
create policy "members edit menus" on public.menus
  for update to authenticated
  using (public.is_member(kitchen_id))
  with check (public.is_member(kitchen_id));

drop policy if exists "members remove menus" on public.menus;
create policy "members remove menus" on public.menus
  for delete to authenticated using (public.is_member(kitchen_id));

revoke all on public.menus from anon;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'menus') then
    alter publication supabase_realtime add table public.menus;
  end if;
end $$;
