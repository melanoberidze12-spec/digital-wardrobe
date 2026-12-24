-- Saved outfits and trips.
-- An outfit is either standalone (built by hand) or belongs to one day of a trip.

begin;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  country text not null default '',
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  limit_kg numeric not null check (limit_kg > 0),
  tips text[] not null default '{}',
  missing_piece jsonb,
  created_at timestamptz not null default now()
);

create table public.trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  date date not null,
  min_temp smallint not null,
  max_temp smallint not null,
  rain_chance smallint not null,
  estimated boolean not null default false,
  activity text not null default '' check (char_length(activity) <= 200),
  confirmed boolean not null default false,
  unique (trip_id, date)
);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Null for standalone outfits. Unique, because a day has exactly one outfit.
  trip_day_id uuid unique references public.trip_days (id) on delete cascade,
  title text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table public.outfit_items (
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  position smallint not null default 0,
  primary key (outfit_id, item_id)
);

create index trips_user_idx on public.trips (user_id, start_date desc);
create index outfits_user_idx on public.outfits (user_id, created_at desc);
create index outfit_items_item_idx on public.outfit_items (item_id);

alter table public.trips enable row level security;
alter table public.trip_days enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

grant select, insert, delete on public.trips, public.trip_days, public.outfits, public.outfit_items to authenticated;
grant update (activity, confirmed) on public.trip_days to authenticated;

create policy "Read own trips" on public.trips
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own trips" on public.trips
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete own trips" on public.trips
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The subqueries below run under the caller's own policies, so they only find the caller's rows.
create policy "Read days of own trips" on public.trip_days
  for select to authenticated using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "Add days to own trips" on public.trip_days
  for insert to authenticated with check (exists (select 1 from public.trips t where t.id = trip_id));
create policy "Change days of own trips" on public.trip_days
  for update to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id))
  with check (exists (select 1 from public.trips t where t.id = trip_id));
create policy "Delete days of own trips" on public.trip_days
  for delete to authenticated using (exists (select 1 from public.trips t where t.id = trip_id));

create policy "Read own outfits" on public.outfits
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own outfits" on public.outfits
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (trip_day_id is null or exists (select 1 from public.trip_days d where d.id = trip_day_id))
  );
create policy "Delete own outfits" on public.outfits
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Read pieces of own outfits" on public.outfit_items
  for select to authenticated using (exists (select 1 from public.outfits o where o.id = outfit_id));
create policy "Add own items to own outfits" on public.outfit_items
  for insert to authenticated with check (
    exists (select 1 from public.outfits o where o.id = outfit_id)
    and exists (select 1 from public.items i where i.id = item_id)
  );
create policy "Remove pieces from own outfits" on public.outfit_items
  for delete to authenticated using (exists (select 1 from public.outfits o where o.id = outfit_id));

-- Writes that touch several tables are functions, so they succeed or fail as a whole.
-- They run with the caller's rights: every policy above still applies.

create function public.save_outfit(p_item_ids uuid[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_outfit_id uuid;
begin
  insert into public.outfits default values returning id into new_outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select new_outfit_id, piece.id, piece.position
    from unnest(p_item_ids) with ordinality as piece (id, position);
  return new_outfit_id;
end;
$$;

create function public.create_trip(p_trip jsonb, p_days jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_trip_id uuid;
  new_day_id uuid;
  new_outfit_id uuid;
  day jsonb;
begin
  insert into public.trips (title, country, start_date, end_date, limit_kg, tips, missing_piece)
  values (
    p_trip ->> 'title',
    p_trip ->> 'country',
    (p_trip ->> 'start_date')::date,
    (p_trip ->> 'end_date')::date,
    (p_trip ->> 'limit_kg')::numeric,
    array(select jsonb_array_elements_text(p_trip -> 'tips')),
    nullif(p_trip -> 'missing_piece', 'null'::jsonb)
  )
  returning id into new_trip_id;

  for day in select value from jsonb_array_elements(p_days) loop
    insert into public.trip_days (trip_id, date, min_temp, max_temp, rain_chance, estimated, activity)
    values (
      new_trip_id,
      (day ->> 'date')::date,
      (day ->> 'min_temp')::smallint,
      (day ->> 'max_temp')::smallint,
      (day ->> 'rain_chance')::smallint,
      (day ->> 'estimated')::boolean,
      day ->> 'activity'
    )
    returning id into new_day_id;

    insert into public.outfits (trip_day_id, title, note)
    values (new_day_id, day ->> 'title', day ->> 'note')
    returning id into new_outfit_id;

    insert into public.outfit_items (outfit_id, item_id, position)
      select new_outfit_id, piece.id::uuid, piece.position
      from jsonb_array_elements_text(day -> 'item_ids') with ordinality as piece (id, position);
  end loop;

  return new_trip_id;
end;
$$;

create function public.confirm_trip_day(p_day_id uuid, p_item_ids uuid[], p_activity text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  day_outfit_id uuid;
begin
  select id into day_outfit_id from public.outfits where trip_day_id = p_day_id;
  if day_outfit_id is null then
    raise exception 'Trip day not found';
  end if;

  update public.trip_days set activity = p_activity, confirmed = true where id = p_day_id;
  delete from public.outfit_items where outfit_id = day_outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select day_outfit_id, piece.id, piece.position
    from unnest(p_item_ids) with ordinality as piece (id, position);
end;
$$;

revoke execute on function
  public.save_outfit(uuid[]), public.create_trip(jsonb, jsonb), public.confirm_trip_day(uuid, uuid[], text)
  from public, anon;
grant execute on function
  public.save_outfit(uuid[]), public.create_trip(jsonb, jsonb), public.confirm_trip_day(uuid, uuid[], text)
  to authenticated;

commit;
