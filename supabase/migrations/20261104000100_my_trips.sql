-- Recovered verbatim from production (supabase_migrations.schema_migrations) on 2026-12-01:
-- this migration was applied to production but never committed to the repository.

-- "Mis viajes": a signed-in traveler lists their own bookings.
-- A booking is theirs when it was made with their account, or without an account using their email.
-- The email only counts once it is confirmed, so nobody reads another person's bookings by signing up with their address.

create or replace function public.get_my_bookings()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select u.id, lower(u.email) as email, u.email_confirmed_at is not null as confirmed
    from auth.users u
    where u.id = auth.uid()
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', b.code,
    'status', b.status,
    'check_in', b.check_in,
    'check_out', b.check_out,
    'guests', b.guests,
    'total_minor', b.total_minor,
    'currency_code', b.currency_code,
    'title', bi.title_snapshot,
    'room', bi.room_option ->> 'name',
    'product_slug', p.slug,
    'place', d.name,
    'place_translations', d.translations,
    'image_url', m.public_url,
    'image_alt', m.alt_text
  ) order by b.check_in desc nulls last, b.created_at desc), '[]'::jsonb)
  from public.bookings b
  cross join me
  cross join lateral (
    select i.title_snapshot, i.room_option, i.product_id
    from public.booking_items i
    where i.booking_id = b.id
    order by i.created_at
    limit 1
  ) bi
  join public.products p on p.id = bi.product_id
  left join public.destinations d on d.id = p.destination_id
  left join lateral (
    select pm.public_url, pm.alt_text
    from public.product_media pm
    where pm.product_id = p.id
    order by pm.sort_order
    limit 1
  ) m on true
  where b.code is not null
    and (b.traveler_id = me.id or (me.confirmed and lower(b.contact_email) = me.email));
$$
;
revoke all on function public.get_my_bookings() from public, anon
;
grant execute on function public.get_my_bookings() to authenticated
;
