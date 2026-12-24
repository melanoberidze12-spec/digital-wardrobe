-- Lets users edit their own clothes. Only the listed columns can change, so an item can never
-- be handed to another user.

begin;

-- Supabase grants update on every column by default, which would override the column list.
revoke update on public.items from authenticated;
grant update (name, category, color, warmth, formality, weight_kg, image_path) on public.items to authenticated;

drop policy if exists "Update own items" on public.items;
create policy "Update own items" on public.items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
