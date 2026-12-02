-- Partner panel as a management tool + structured negotiation (counter-offers).
--
-- 1. Portfolio: every room (hotels) or whole unit (apartments) keeps the partner's normal price and whether it is
--    available. Partners can change price and availability at ANY time (also while Tripya reviews an offer or after
--    it is published) through set_partner_unit_inventory; the rest of the data stays locked during review.
-- 2. Negotiation: Tripya answers a proposal with concrete prices (counter_partner_proposal). The partner accepts the
--    counter-offer with one click (accept_partner_counter) or sends a new proposal. Accepted prices are stored in
--    agreed_price_minor and publish_partner_proposal uses them. Only admins publish (unchanged rule).
-- See DECISIONS.md (ADR panel de socios: gestión y contraofertas).

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table public.partner_units
  add column if not exists regular_price_minor bigint,
  add column if not exists is_available boolean not null default true,
  add column if not exists bedrooms integer,
  add column if not exists bathrooms integer;

alter table public.partner_units drop constraint if exists partner_units_regular_price_check;
alter table public.partner_units add constraint partner_units_regular_price_check
  check (regular_price_minor is null or regular_price_minor between 1 and 100000000000);
alter table public.partner_units drop constraint if exists partner_units_bedrooms_check;
alter table public.partner_units add constraint partner_units_bedrooms_check check (bedrooms is null or bedrooms between 0 and 50);
alter table public.partner_units drop constraint if exists partner_units_bathrooms_check;
alter table public.partner_units add constraint partner_units_bathrooms_check check (bathrooms is null or bathrooms between 0 and 50);

alter table public.partner_proposal_items
  add column if not exists counter_price_minor bigint,
  add column if not exists agreed_price_minor bigint;

alter table public.partner_proposal_items drop constraint if exists partner_items_counter_check;
alter table public.partner_proposal_items add constraint partner_items_counter_check
  check (counter_price_minor is null or (counter_price_minor > 0 and counter_price_minor <= regular_price_minor));
alter table public.partner_proposal_items drop constraint if exists partner_items_agreed_check;
alter table public.partner_proposal_items add constraint partner_items_agreed_check
  check (agreed_price_minor is null or (agreed_price_minor > 0 and agreed_price_minor <= regular_price_minor));

alter table public.partner_proposals
  add column if not exists countered_at timestamptz,
  add column if not exists accepted_by text;

alter table public.partner_proposals drop constraint if exists partner_proposals_accepted_by_check;
alter table public.partner_proposals add constraint partner_proposals_accepted_by_check
  check (accepted_by is null or accepted_by in ('partner', 'tripya'));

-- Counter and agreed prices are written only by the functions below (the table has no write grant for partners).

-- Bs formatting for the automatic chat messages: 8500 -> "85", 8550 -> "85.50".
create or replace function public.partner_bs(p_minor bigint)
returns text
language sql
immutable
set search_path = public
as $$
  select 'Bs ' || regexp_replace(to_char(p_minor / 100.0, 'FM999999999990.00'), '\.00$', '');
$$;

-- ---------------------------------------------------------------------------
-- 2. Price and availability: management data, editable at any time by the partner
-- ---------------------------------------------------------------------------
create or replace function public.set_partner_unit_inventory(p_unit_ids uuid[], p_is_available boolean, p_regular_price_minor bigint, p_set_price boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_unit_ids is null or cardinality(p_unit_ids) not between 1 and 500 then
    raise exception 'invalid_units';
  end if;
  if exists (
    select 1 from unnest(p_unit_ids) as t(unit_id)
    left join public.partner_units u on u.id = t.unit_id
    left join public.partner_listings l on l.id = u.listing_id
    where l.id is null or not (public.is_admin() or public.is_provider_member(l.provider_id))
  ) then
    raise exception 'not_allowed';
  end if;
  if p_set_price and p_regular_price_minor is not null and p_regular_price_minor not between 1 and 100000000000 then
    raise exception 'invalid_prices';
  end if;
  update public.partner_units
  set is_available = coalesce(p_is_available, is_available),
      regular_price_minor = case when p_set_price then p_regular_price_minor else regular_price_minor end
  where id = any(p_unit_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Tripya counter-offer
-- p_items: [{"id": <partner_proposal_items.id>, "counter_price_minor": 8500}, ...] (items left out keep the partner's price)
-- ---------------------------------------------------------------------------
create or replace function public.counter_partner_proposal(p_proposal_id uuid, p_items jsonb, p_message text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proposal public.partner_proposals%rowtype;
  v_item jsonb;
  v_row public.partner_proposal_items%rowtype;
  v_price bigint;
  v_lines text := '';
  v_message text := nullif(trim(coalesce(p_message, '')), '');
  v_listing_name text;
  v_set integer := 0;
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  select * into v_proposal from public.partner_proposals where id = p_proposal_id for update;
  if not found then
    raise exception 'proposal_not_found';
  end if;
  if v_proposal.status not in ('sent', 'negotiating') then
    raise exception 'invalid_status';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'invalid_prices';
  end if;
  if length(coalesce(v_message, '')) > 1500 then
    raise exception 'text_too_long';
  end if;

  -- A new counter-offer replaces the previous one.
  update public.partner_proposal_items set counter_price_minor = null where proposal_id = p_proposal_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(v_item ->> 'id', '') !~ '^[0-9a-f-]{36}$'
       or coalesce(jsonb_typeof(v_item -> 'counter_price_minor'), '') <> 'number'
       or (v_item ->> 'counter_price_minor') !~ '^\d{1,12}$' then
      raise exception 'invalid_prices';
    end if;
    select * into v_row from public.partner_proposal_items where id = (v_item ->> 'id')::uuid and proposal_id = p_proposal_id;
    if not found then
      raise exception 'invalid_prices';
    end if;
    v_price := (v_item ->> 'counter_price_minor')::bigint;
    if v_price <= 0 or v_price > v_row.regular_price_minor then
      raise exception 'invalid_prices';
    end if;
    update public.partner_proposal_items set counter_price_minor = v_price where id = v_row.id;
    v_set := v_set + 1;
    v_lines := v_lines || E'\n• ' || coalesce('Habitación ' || v_row.room_type, 'Precio') || ': '
      || public.partner_bs(v_price) || ' (tu oferta: ' || public.partner_bs(v_row.offered_price_minor) || ')';
  end loop;
  if v_set = 0 then
    raise exception 'invalid_prices';
  end if;

  perform set_config('tripya.partner_flow', 'on', true);
  update public.partner_proposals
  set status = 'negotiating', countered_at = now(), decided_at = now(), decided_by = auth.uid(),
      admin_reply = coalesce(v_message, admin_reply)
  where id = p_proposal_id;
  update public.partner_listings set status = 'negotiating' where id = v_proposal.listing_id and status in ('submitted', 'negotiating');

  select name into v_listing_name from public.partner_listings where id = v_proposal.listing_id;
  insert into public.partner_messages (proposal_id, author_id, author_role, body)
  values (p_proposal_id, auth.uid(), 'tripya',
    left('Contraoferta de Tripya para «' || v_listing_name || '»:' || v_lines
      || case when v_message is not null then E'\n\n' || v_message else '' end
      || E'\n\nSi te parece bien, pulsa «Aceptar contraoferta» en tu panel.', 2000));
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. The partner accepts Tripya's counter-offer (one click)
-- ---------------------------------------------------------------------------
create or replace function public.accept_partner_counter(p_proposal_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proposal public.partner_proposals%rowtype;
begin
  select * into v_proposal from public.partner_proposals where id = p_proposal_id for update;
  if not found or not public.is_provider_member(v_proposal.provider_id) then
    raise exception 'not_allowed';
  end if;
  if v_proposal.status <> 'negotiating' or v_proposal.countered_at is null
     or not exists (select 1 from public.partner_proposal_items where proposal_id = p_proposal_id and counter_price_minor is not null) then
    raise exception 'no_counter_offer';
  end if;

  update public.partner_proposal_items set agreed_price_minor = coalesce(counter_price_minor, offered_price_minor) where proposal_id = p_proposal_id;

  perform set_config('tripya.partner_flow', 'on', true);
  update public.partner_proposals set status = 'accepted', accepted_by = 'partner' where id = p_proposal_id;
  update public.partner_listings set status = 'accepted' where id = v_proposal.listing_id and status = 'negotiating';
  insert into public.partner_messages (proposal_id, author_id, author_role, body)
  values (p_proposal_id, auth.uid(), 'partner', '¡Acepto la contraoferta de Tripya! Trato hecho.');
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Publishing uses the agreed prices (counter-offer accepted by the partner) when there are any
-- ---------------------------------------------------------------------------
create or replace function public.publish_partner_proposal(
  p_proposal_id uuid,
  p_destination_id uuid,
  p_slug text,
  p_title text,
  p_original_minor bigint,
  p_promo_minor bigint,
  p_media jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proposal public.partner_proposals%rowtype;
  v_listing public.partner_listings%rowtype;
  v_base_offered bigint;
  v_unit text;
  v_rooms jsonb := '[]'::jsonb;
  v_capacity integer;
  v_slug text := left(regexp_replace(lower(coalesce(p_slug, '')), '[^a-z0-9-]+', '-', 'g'), 70);
  v_product uuid;
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  select * into v_proposal from public.partner_proposals where id = p_proposal_id for update;
  if not found or v_proposal.status not in ('sent', 'negotiating', 'accepted') then
    raise exception 'invalid_status';
  end if;
  select * into v_listing from public.partner_listings where id = v_proposal.listing_id for update;
  if v_listing.product_id is not null then
    raise exception 'already_published';
  end if;
  if p_destination_id is null or not exists (select 1 from public.destinations where id = p_destination_id) then
    raise exception 'destination_required';
  end if;
  if p_original_minor is null or p_promo_minor is null or p_promo_minor <= 0 or p_promo_minor > p_original_minor then
    raise exception 'invalid_prices';
  end if;
  if length(trim(coalesce(p_title, ''))) < 3 or length(v_slug) < 3 then
    raise exception 'invalid_title';
  end if;
  if exists (select 1 from public.products where slug = v_slug) then
    v_slug := left(v_slug, 64) || '-' || substr(md5(random()::text), 1, 5);
  end if;

  -- Tripya accepting the partner's own prices also fixes the agreed price.
  update public.partner_proposal_items set agreed_price_minor = coalesce(agreed_price_minor, offered_price_minor) where proposal_id = p_proposal_id;

  select min(agreed_price_minor), min(pricing_unit) into v_base_offered, v_unit from public.partner_proposal_items where proposal_id = p_proposal_id;

  if v_listing.kind = 'hotel' then
    -- One bookable option per proposed room type, cheapest first; supplement = difference with the cheapest agreed price.
    select coalesce(jsonb_agg(room order by (room ->> 'supplement_minor')::bigint, room ->> 'name'), '[]'::jsonb) into v_rooms
    from (
      select jsonb_build_object(
        'id', left(regexp_replace(lower(i.room_type), '[^a-z0-9]+', '-', 'g'), 40) || '-' || i.sort_order,
        'name', i.room_type,
        'description', coalesce((select u.description from public.partner_units u where u.listing_id = v_listing.id and u.room_type = i.room_type and u.description <> '' limit 1), ''),
        'image_url', (select m ->> 'url' from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) m
                       join public.partner_units u on u.id::text = m ->> 'unit_id'
                       where u.listing_id = v_listing.id and u.room_type = i.room_type limit 1),
        'features', coalesce((select to_jsonb(u.features) from public.partner_units u where u.listing_id = v_listing.id and u.room_type = i.room_type and cardinality(u.features) > 0 limit 1), '[]'::jsonb),
        'beds', (select u.beds from public.partner_units u where u.listing_id = v_listing.id and u.room_type = i.room_type and u.beds is not null limit 1),
        'size_m2', (select u.size_m2 from public.partner_units u where u.listing_id = v_listing.id and u.room_type = i.room_type and u.size_m2 is not null limit 1),
        'max_guests', (select max(u.max_guests) from public.partner_units u where u.listing_id = v_listing.id and u.room_type = i.room_type),
        'supplement_minor', i.agreed_price_minor - v_base_offered
      ) as room
      from public.partner_proposal_items i
      where i.proposal_id = p_proposal_id and i.room_type is not null
    ) rooms;
    select max((r ->> 'max_guests')::integer) into v_capacity from jsonb_array_elements(v_rooms) r;
  else
    select max(max_guests) into v_capacity from public.partner_units where listing_id = v_listing.id;
  end if;

  insert into public.products (provider_id, destination_id, type, slug, title, description, currency_code, base_price_minor, duration_label,
    includes, excludes, property_type, pricing_unit, capacity_max, min_nights, amenities, booking_conditions, cancellation_policy,
    check_in_time, check_out_time, stay_available_from, stay_available_to, address, latitude, longitude, perks, room_options, itinerary, is_published)
  values (v_listing.provider_id, p_destination_id,
    case when v_listing.kind = 'package' then 'package'::public.product_type else 'accommodation'::public.product_type end,
    v_slug, trim(p_title), v_listing.description, v_proposal.currency_code, p_promo_minor, v_listing.duration_label,
    v_listing.includes, v_listing.excludes,
    case when v_listing.kind = 'package' then null else coalesce(v_listing.property_type, case when v_listing.kind = 'hotel' then 'hotel' else 'apartment' end) end,
    coalesce(v_unit, case when v_listing.kind = 'package' then 'per_person' else 'per_night' end),
    v_capacity, 1, v_listing.amenities, v_listing.rules, '', v_listing.check_in_time, v_listing.check_out_time,
    v_proposal.valid_from, v_proposal.valid_to, v_listing.address, v_listing.latitude, v_listing.longitude,
    coalesce((select array_agg(trim(line)) from regexp_split_to_table(v_proposal.benefits, '\n') line where trim(line) <> ''), '{}'),
    v_rooms, v_listing.itinerary, true)
  returning id into v_product;

  insert into public.product_media (product_id, storage_path, public_url, alt_text, sort_order)
  select v_product, m ->> 'path', m ->> 'url', trim(p_title), (row_number() over ())::integer - 1
  from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) m
  where (m ->> 'url') like 'https://%' or (m ->> 'url') like 'http://127.0.0.1:%' or (m ->> 'url') like 'http://localhost:%';

  insert into public.offers (product_id, kind, title, original_price_minor, promotional_price_minor, currency_code, starts_at, featured, is_published)
  values (v_product, 'normal', trim(p_title), p_original_minor, p_promo_minor, v_proposal.currency_code, now(), false, true);

  perform set_config('tripya.partner_flow', 'on', true);
  update public.partner_proposals
  set status = 'accepted', accepted_by = coalesce(accepted_by, 'tripya'), decided_at = now(), decided_by = auth.uid()
  where id = p_proposal_id;
  update public.partner_listings set status = 'published', product_id = v_product where id = v_listing.id;
  insert into public.partner_messages (proposal_id, author_id, author_role, body)
  values (p_proposal_id, auth.uid(), 'tripya', '¡Aceptamos tu oferta! Ya está publicada en Tripya.');
  return v_slug;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Grants
-- ---------------------------------------------------------------------------
revoke all on function public.partner_bs(bigint), public.set_partner_unit_inventory(uuid[], boolean, bigint, boolean),
  public.counter_partner_proposal(uuid, jsonb, text), public.accept_partner_counter(uuid) from public, anon;
grant execute on function public.set_partner_unit_inventory(uuid[], boolean, bigint, boolean),
  public.counter_partner_proposal(uuid, jsonb, text), public.accept_partner_counter(uuid) to authenticated;
