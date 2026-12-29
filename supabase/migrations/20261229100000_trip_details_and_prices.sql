-- Optional brand and price for clothes, and trips whose details can be changed and planned again.
-- Safe to run before the app is updated: everything the previous version uses keeps working.

begin;

alter table public.items
  add column brand text check (char_length(brand) between 1 and 60),
  add column price numeric(8, 2) check (price >= 0);
grant update (brand, price) on public.items to authenticated;

-- The answers given in the trip form, to fill it in again. Trips from before this have none.
alter table public.trips add column request jsonb not null default '{}';

revoke update on public.trips from authenticated;
grant update (title, country, start_date, end_date, limit_kg, tips, missing_piece, request)
  on public.trips to authenticated;
create policy "Change own trips" on public.trips
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- All functions below run with the caller's rights, so the policies of every table apply.

-- Adds planned days with their outfits to a trip.
create function public.add_trip_days(p_trip_id uuid, p_days jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  new_day_id uuid;
  new_outfit_id uuid;
  day jsonb;
begin
  for day in select value from jsonb_array_elements(p_days) loop
    insert into public.trip_days (trip_id, date, min_temp, max_temp, rain_chance, estimated, activity, confirmed)
    values (
      p_trip_id,
      (day ->> 'date')::date,
      (day ->> 'min_temp')::smallint,
      (day ->> 'max_temp')::smallint,
      (day ->> 'rain_chance')::smallint,
      (day ->> 'estimated')::boolean,
      day ->> 'activity',
      coalesce((day ->> 'confirmed')::boolean, false)
    )
    returning id into new_day_id;

    insert into public.outfits (trip_day_id, title, note)
    values (new_day_id, day ->> 'title', day ->> 'note')
    returning id into new_outfit_id;

    insert into public.outfit_items (outfit_id, item_id, position)
      select new_outfit_id, piece.id::uuid, piece.position
      from jsonb_array_elements_text(day -> 'item_ids') with ordinality as piece (id, position);
  end loop;
end;
$$;

create or replace function public.create_trip(p_trip jsonb, p_days jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_trip_id uuid;
begin
  insert into public.trips (title, country, start_date, end_date, limit_kg, tips, missing_piece, request)
  values (
    p_trip ->> 'title',
    p_trip ->> 'country',
    (p_trip ->> 'start_date')::date,
    (p_trip ->> 'end_date')::date,
    (p_trip ->> 'limit_kg')::numeric,
    array(select jsonb_array_elements_text(p_trip -> 'tips')),
    nullif(p_trip -> 'missing_piece', 'null'::jsonb),
    coalesce(p_trip -> 'request', '{}')
  )
  returning id into new_trip_id;
  perform public.add_trip_days(new_trip_id, p_days);
  return new_trip_id;
end;
$$;

-- Replaces the details and all days of a trip. If anything fails, the old plan stays.
create function public.update_trip(p_trip_id uuid, p_trip jsonb, p_days jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
begin
  update public.trips set
    title = p_trip ->> 'title',
    country = p_trip ->> 'country',
    start_date = (p_trip ->> 'start_date')::date,
    end_date = (p_trip ->> 'end_date')::date,
    limit_kg = (p_trip ->> 'limit_kg')::numeric,
    tips = array(select jsonb_array_elements_text(p_trip -> 'tips')),
    missing_piece = nullif(p_trip -> 'missing_piece', 'null'::jsonb),
    request = coalesce(p_trip -> 'request', '{}')
  where id = p_trip_id;
  if not found then
    raise exception 'Trip not found';
  end if;
  delete from public.trip_days where trip_id = p_trip_id;
  perform public.add_trip_days(p_trip_id, p_days);
  return p_trip_id;
end;
$$;

revoke execute on function public.add_trip_days(uuid, jsonb), public.update_trip(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.add_trip_days(uuid, jsonb), public.update_trip(uuid, jsonb, jsonb) to authenticated;

commit;
