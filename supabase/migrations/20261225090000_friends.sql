-- Sharing a wardrobe with chosen people. Nothing is public: a share names one email address, and
-- it works once somebody logs in with that address.

begin;

-- Pieces the owner has unselected stay invisible to everyone else.
alter table public.items add column shared boolean not null default true;
grant update (shared) on public.items to authenticated;

create table public.wardrobe_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  owner_name text not null default '' check (char_length(owner_name) <= 40),
  owner_email text not null default lower(auth.jwt() ->> 'email'),
  viewer_email text not null check (viewer_email = lower(viewer_email) and char_length(viewer_email) <= 254),
  created_at timestamptz not null default now(),
  unique (owner_id, viewer_email)
);
create index wardrobe_shares_viewer_idx on public.wardrobe_shares (viewer_email, owner_id);

alter table public.wardrobe_shares enable row level security;
grant select, insert, delete on public.wardrobe_shares to authenticated;

create policy "See shares given and received" on public.wardrobe_shares
  for select to authenticated
  using ((select auth.uid()) = owner_id or viewer_email = lower((select auth.jwt()) ->> 'email'));
-- The email must be the owner's real one, so nobody can pose as someone else.
create policy "Share own wardrobe" on public.wardrobe_shares
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and owner_email = lower((select auth.jwt()) ->> 'email')
    and viewer_email <> owner_email
  );
-- Either side can end it.
create policy "End shares given and received" on public.wardrobe_shares
  for delete to authenticated
  using ((select auth.uid()) = owner_id or viewer_email = lower((select auth.jwt()) ->> 'email'));

create policy "See clothes shared by friends" on public.items
  for select to authenticated
  using (
    shared and exists (
      select 1 from public.wardrobe_shares s
      where s.owner_id = items.user_id and s.viewer_email = lower((select auth.jwt()) ->> 'email')
    )
  );
-- Restrictive policies are checked in addition to all others. Now that friends can see an item,
-- these guarantee that seeing never leads to changing.
create policy "Only the owner changes items" on public.items
  as restrictive for update to authenticated using ((select auth.uid()) = user_id);
create policy "Only the owner deletes items" on public.items
  as restrictive for delete to authenticated using ((select auth.uid()) = user_id);

-- A photo is visible to whoever can see its item. The folder must be the item owner's own, or an
-- item pointing at somebody else's file would open that file.
create policy "See photos of visible items" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'wardrobe' and exists (
      select 1 from public.items i
      where i.image_path = objects.name and i.user_id::text = (storage.foldername(objects.name))[1]
    )
  );
create policy "Only the owner changes wardrobe photos" on storage.objects
  as restrictive for update to authenticated
  using (bucket_id <> 'wardrobe' or (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Only the owner deletes wardrobe photos" on storage.objects
  as restrictive for delete to authenticated
  using (bucket_id <> 'wardrobe' or (storage.foldername(name))[1] = (select auth.uid())::text);

-- Outfits a friend put together for someone, waiting to be kept or removed.
create table public.outfit_suggestions (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_name text not null default '' check (char_length(from_name) <= 40),
  from_email text not null default lower(auth.jwt() ->> 'email'),
  to_user uuid not null references auth.users (id) on delete cascade,
  item_ids uuid[] not null check (cardinality(item_ids) between 1 and 15),
  created_at timestamptz not null default now()
);
create index outfit_suggestions_to_idx on public.outfit_suggestions (to_user, created_at desc);

alter table public.outfit_suggestions enable row level security;
grant select, insert, delete on public.outfit_suggestions to authenticated;

create policy "See own suggestions" on public.outfit_suggestions
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));
-- Only people who were given access to a wardrobe can suggest outfits to its owner.
create policy "Suggest to friends" on public.outfit_suggestions
  for insert to authenticated
  with check (
    (select auth.uid()) = from_user
    and from_email = lower((select auth.jwt()) ->> 'email')
    and exists (
      select 1 from public.wardrobe_shares s
      where s.owner_id = to_user and s.viewer_email = lower((select auth.jwt()) ->> 'email')
    )
  );
create policy "Remove own suggestions" on public.outfit_suggestions
  for delete to authenticated using ((select auth.uid()) in (from_user, to_user));

commit;
