-- Smoke test: the partner panel as a management tool + negotiation with counter-offer, end to end.
--
--   1. A partner (socio) has an apartment with its normal price and availability (portfolio).
--   2. The partner offers it to Tripya at a lower price (submit_partner_proposal).
--   3. Tripya answers with a counter-offer (counter_partner_proposal); the partner cannot counter for Tripya.
--   4. The partner accepts the counter-offer with one click (accept_partner_counter).
--   5. Tripya publishes it and the public offer uses the agreed price (publish_partner_proposal).
--   Also: price/availability stay editable while the offer is under review; other partners cannot touch them.
--
-- SAFE ON ANY DATABASE: everything runs in one DO block that always ends by raising an exception,
-- so Postgres rolls back every row it created.
--
-- Run (local):  docker exec -i supabase_db_sblocal psql -U postgres -d postgres < supabase/tests/partner_negotiation_smoke.sql
-- The error message "RESULTADO OK: N · FALLAS: 0" means every check passed.

do $$
declare
  v_admin uuid;
  v_partner uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_provider uuid;
  v_provider_b uuid;
  v_listing uuid;
  v_unit uuid;
  v_proposal uuid;
  v_item uuid;
  v_destination uuid;
  v_slug text;
  v_n integer;
  v_status text;
  v_price bigint;
  v_ok integer := 0;
  v_fail integer := 0;
  v_log text := '';
begin
  select user_id into v_admin from public.user_roles where role = 'admin' order by user_id limit 1;
  select id into v_destination from public.destinations where kind = 'city' order by name limit 1;
  if v_admin is null or v_destination is null then
    raise exception 'RESULTADO: hace falta un usuario admin y un destino para ejecutar la prueba';
  end if;

  -- Setup (as superuser): two partners, each with a user.
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_partner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prueba-neg-' || substr(md5(random()::text), 1, 8) || '@example.com', '', now(), '{"provider":"email"}', '{}', now(), now()),
         (v_stranger, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prueba-neg-' || substr(md5(random()::text), 1, 8) || '@example.com', '', now(), '{"provider":"email"}', '{}', now(), now());
  insert into public.providers (trade_name, legal_name, partner_type, email, city, status, owner_id, country_code)
  values ('PRUEBA Deptos Test', 'PRUEBA Deptos Test', 'owner', 'prueba-deptos@example.com', 'Cochabamba', 'approved', v_admin, 'BO') returning id into v_provider;
  insert into public.providers (trade_name, legal_name, partner_type, email, city, status, owner_id, country_code)
  values ('PRUEBA Otro Socio', 'PRUEBA Otro Socio', 'owner', 'prueba-otro@example.com', 'Sucre', 'approved', v_admin, 'BO') returning id into v_provider_b;
  insert into public.provider_members (provider_id, user_id) values (v_provider, v_partner), (v_provider_b, v_stranger);

  -- ---------- 1. Portfolio: the apartment with price and availability ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_partner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.partner_listings (provider_id, kind, name, city_text, description) values (v_provider, 'apartment', 'PRUEBA Depto 1', 'Cochabamba', 'Depto de prueba') returning id into v_listing;
  insert into public.partner_units (listing_id, label, room_type, max_guests, bedrooms, bathrooms, regular_price_minor)
  values (v_listing, 'Unidad', 'Alojamiento completo', 4, 2, 1, 10000) returning id into v_unit;
  insert into public.partner_media (listing_id, storage_path) values (v_listing, v_provider || '/' || v_listing || '/general/prueba.jpg');
  v_ok := v_ok + 1; v_log := v_log || E'\nOK  1. El socio registra su departamento con precio normal Bs 100, 2 dormitorios y 4 personas';

  -- ---------- 2. Offer to Tripya: Bs 90 ----------
  v_proposal := public.submit_partner_proposal(v_listing, '[{"room_type": null, "regular_price_minor": 10000, "offered_price_minor": 9000, "pricing_unit": "per_night"}]'::jsonb, null, null, 'Garaje gratis', '');
  select status::text into v_status from public.partner_listings where id = v_listing;
  if v_status = 'submitted' then v_ok := v_ok + 1; v_log := v_log || E'\nOK  2. Ofrece el depto a Tripya a Bs 90 (oferta enviada)';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 2. Estado tras enviar: ' || v_status; end if;
  select id into v_item from public.partner_proposal_items where proposal_id = v_proposal;

  -- Management data stays editable during review.
  begin
    perform public.set_partner_unit_inventory(array[v_unit], false, 11000, true);
    select regular_price_minor into v_price from public.partner_units where id = v_unit and not is_available;
    if v_price = 11000 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  3. Durante la revisión puede cambiar precio y disponibilidad';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 3. No se guardó precio/disponibilidad'; end if;
    perform public.set_partner_unit_inventory(array[v_unit], true, 10000, true);
  exception when others then
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 3. set_partner_unit_inventory: ' || sqlerrm;
  end;

  update public.partner_units set description = 'cambio prohibido' where id = v_unit;
  get diagnostics v_n = row_count;
  if v_n = 0 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  4. Los demás datos quedan bloqueados mientras Tripya revisa';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 4. Pudo editar la descripción durante la revisión'; end if;

  begin
    perform public.counter_partner_proposal(v_proposal, jsonb_build_array(jsonb_build_object('id', v_item, 'counter_price_minor', 8000)), 'trampa');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 5. El socio pudo hacer una contraoferta en nombre de Tripya';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK  5. El socio no puede contraofertar en nombre de Tripya';
  end;

  begin
    perform public.accept_partner_counter(v_proposal);
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 6. Pudo aceptar una contraoferta que no existe';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK  6. No puede aceptar sin contraoferta de Tripya';
  end;

  -- Another partner cannot see or touch it.
  perform set_config('request.jwt.claims', json_build_object('sub', v_stranger, 'role', 'authenticated')::text, true);
  select count(*) into v_n from public.partner_units where id = v_unit;
  begin
    perform public.set_partner_unit_inventory(array[v_unit], false, 1, true);
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 7. Otro socio pudo cambiar el precio';
  exception when others then
    if v_n = 0 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  7. Otro socio no ve ni cambia este departamento';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 7. Otro socio ve el departamento'; end if;
  end;

  -- ---------- 3. Tripya counter-offer: Bs 80 ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  begin
    perform public.counter_partner_proposal(v_proposal, jsonb_build_array(jsonb_build_object('id', v_item, 'counter_price_minor', 20000)), '');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 8. Aceptó una contraoferta mayor al precio normal';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK  8. Rechaza contraofertas mayores al precio normal del socio';
  end;
  perform public.counter_partner_proposal(v_proposal, jsonb_build_array(jsonb_build_object('id', v_item, 'counter_price_minor', 8000)), 'Bs 90 todavía es caro para nosotros.');
  select status::text into v_status from public.partner_proposals where id = v_proposal;
  select count(*) into v_n from public.partner_messages where proposal_id = v_proposal and author_role = 'tripya' and body like '%Bs 80 (tu oferta: Bs 90)%';
  if v_status = 'negotiating' and v_n = 1 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  9. Tripya contraoferta Bs 80 y el socio recibe el mensaje en el chat';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 9. Estado ' || v_status || ', mensajes ' || v_n; end if;

  -- ---------- 4. The partner accepts with one click ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_partner, 'role', 'authenticated')::text, true);
  perform public.accept_partner_counter(v_proposal);
  select p.status::text, i.agreed_price_minor into v_status, v_price from public.partner_proposals p join public.partner_proposal_items i on i.proposal_id = p.id where p.id = v_proposal;
  if v_status = 'accepted' and v_price = 8000 and (select status from public.partner_listings where id = v_listing) = 'accepted' then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 10. El socio acepta la contraoferta: trato hecho a Bs 80, listo para publicar';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 10. Tras aceptar: ' || coalesce(v_status, 'null') || ' / ' || coalesce(v_price::text, 'null'); end if;

  begin
    perform public.publish_partner_proposal(v_proposal, v_destination, 'prueba-depto', 'PRUEBA Depto 1', 10000, 8000, '[]'::jsonb);
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 11. El socio pudo publicar por su cuenta';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 11. El socio no puede publicar: solo Tripya';
  end;

  -- ---------- 5. Tripya publishes with the agreed price ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  v_slug := public.publish_partner_proposal(v_proposal, v_destination, 'prueba-depto-neg', 'PRUEBA Depto 1', 10000, 8000, '[]'::jsonb);
  select o.promotional_price_minor into v_price from public.offers o join public.products p on p.id = o.product_id where p.slug = v_slug;
  if v_price = 8000 and (select status from public.partner_listings where id = v_listing) = 'published' then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 12. Tripya publica con un clic: oferta pública a Bs 80';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 12. Precio publicado: ' || coalesce(v_price::text, 'null'); end if;

  execute 'reset role';
  -- Always roll back: nothing created above is kept.
  raise exception E'RESULTADO OK: % · FALLAS: % (todo revertido, nada guardado)%', v_ok, v_fail, v_log;
end;
$$;
