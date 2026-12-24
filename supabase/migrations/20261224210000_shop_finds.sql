-- Clothes seen in a shop that the user hasn't decided on. Kept apart from items, so they never
-- appear in the wardrobe, in outfits or in trips.

begin;

create table public.shop_finds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  category text not null,
  color text not null,
  warmth smallint not null,
  formality text not null,
  weight_kg numeric not null,
  image_path text not null,
  reason text not null default '',
  -- The suggested outfits as shown at the time: [{ title, note, pieceIds }].
  outfits jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create index shop_finds_user_idx on public.shop_finds (user_id, created_at desc);

alter table public.shop_finds enable row level security;
grant select, insert, delete on public.shop_finds to authenticated;

create policy "Read own finds" on public.shop_finds
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own finds" on public.shop_finds
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete own finds" on public.shop_finds
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Moves a find into the wardrobe in one transaction, so it can't be lost or end up in both places.
-- Runs with the caller's rights: the policies of both tables apply.
create function public.buy_find(p_find_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  find public.shop_finds;
begin
  delete from public.shop_finds where id = p_find_id returning * into find;
  if find.id is null then
    raise exception 'Find not found';
  end if;
  insert into public.items (name, category, color, warmth, formality, weight_kg, image_path)
  values (find.name, find.category, find.color, find.warmth, find.formality, find.weight_kg, find.image_path);
end;
$$;

revoke execute on function public.buy_find(uuid) from public, anon;
grant execute on function public.buy_find(uuid) to authenticated;

commit;
