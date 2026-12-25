-- Limits the paid AI pictures: 3 per person in total and 100 per month for the whole app.
--
-- To give someone 10 more, run this in the SQL editor:
--   select public.give_ai_pictures('friend@example.com', 10);
-- To remove the limit for one address:
--   insert into public.ai_picture_allowances (email, pictures) values ('me@example.com', null)
--   on conflict (email) do update set pictures = null;

begin;

-- Only people who differ from the default of 3 have a row. "pictures" is the total they may ever
-- make, including those already made; null means unlimited.
create table public.ai_picture_allowances (
  email text primary key check (email = lower(email)),
  pictures integer check (pictures >= 0)
);

-- One row per attempt. Counted by email rather than by account, so that deleting an account and
-- signing up again doesn't bring new free pictures.
create table public.ai_pictures (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  failed boolean not null default false,
  created_at timestamptz not null default now()
);
create index ai_pictures_email_idx on public.ai_pictures (email, created_at);
create index ai_pictures_created_idx on public.ai_pictures (created_at);

-- No policies on purpose: the app reaches both tables only through the functions below.
alter table public.ai_picture_allowances enable row level security;
alter table public.ai_pictures enable row level security;
revoke all on public.ai_picture_allowances, public.ai_pictures from anon, authenticated;

-- How many pictures the current user can still make; null means unlimited.
create function public.ai_pictures_left() returns integer
language sql stable security definer set search_path = '' as $$
  -- The case keeps null as null; greatest() on its own ignores nulls and would return 0.
  select case when allowed.pictures is not null then greatest(0, allowed.pictures - (
    select count(*) from public.ai_pictures p
    where p.email = lower(auth.jwt() ->> 'email') and not p.failed
  ))::integer end
  from (
    -- An existing row wins even when its value is null, which coalesce alone would turn into 3.
    select a.pictures from public.ai_picture_allowances a where a.email = lower(auth.jwt() ->> 'email')
    union all
    select 3 where not exists (
      select 1 from public.ai_picture_allowances a where a.email = lower(auth.jwt() ->> 'email')
    )
  ) allowed;
$$;

-- Uses up one picture. Returns {status: 'ok', id} or a status of 'used_up' or 'app_limit'.
create function public.take_ai_picture() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller text := lower(auth.jwt() ->> 'email');
  remaining integer;
  new_id uuid;
begin
  if caller is null then
    raise exception 'Not logged in';
  end if;
  -- One at a time, so that simultaneous requests can't all see the same last picture.
  perform pg_catalog.pg_advisory_xact_lock(4207311);

  remaining := public.ai_pictures_left();
  if remaining = 0 then
    return jsonb_build_object('status', 'used_up');
  end if;
  -- Failed attempts count here, because some of them are billed too.
  if remaining is not null and (
    select count(*) from public.ai_pictures p where p.created_at >= date_trunc('month', now())
  ) >= 100 then
    return jsonb_build_object('status', 'app_limit');
  end if;

  insert into public.ai_pictures (email) values (caller) returning id into new_id;
  return jsonb_build_object('status', 'ok', 'id', new_id);
end;
$$;

-- Gives a picture back after the AI failed. Users could call this themselves for a picture that did
-- work, so it is limited to recent attempts and to 5 in 30 days.
create function public.return_ai_picture(picture_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller text := lower(auth.jwt() ->> 'email');
begin
  perform pg_catalog.pg_advisory_xact_lock(4207311);
  update public.ai_pictures p set failed = true
  where p.id = picture_id and p.email = caller and not p.failed
    and p.created_at > now() - interval '10 minutes'
    and (
      select count(*) from public.ai_pictures f
      where f.email = caller and f.failed and f.created_at > now() - interval '30 days'
    ) < 5;
end;
$$;

-- For the owner, in the SQL editor. Returns the person's new total.
create function public.give_ai_pictures(person text, extra integer) returns integer
language sql set search_path = '' as $$
  insert into public.ai_picture_allowances as a (email, pictures)
  values (lower(trim(person)), 3 + extra)
  on conflict (email) do update set pictures = a.pictures + extra
  returning pictures;
$$;

revoke execute on function public.ai_pictures_left(), public.take_ai_picture(),
  public.return_ai_picture(uuid), public.give_ai_pictures(text, integer) from public, anon, authenticated;
grant execute on function public.ai_pictures_left(), public.take_ai_picture(),
  public.return_ai_picture(uuid) to authenticated;

commit;
