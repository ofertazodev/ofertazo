-- Smoke test: registering a new partner (socio) end to end, as the admin panel and the partner portal do it.
--
--   1. An admin registers the partner (admin → Socios → nuevo socio: insert into providers).
--   2. The admin gives panel access to an email (grant_partner_access → invite).
--   3. The partner creates an account with that email (auth.users insert → handle_new_user links the invite).
--   4. The partner sees only its own business in /socios and can start a listing; it cannot touch other partners.
--
-- SAFE ON ANY DATABASE: everything runs in one DO block that always ends by raising an exception,
-- so Postgres rolls back every row it created. No email is sent (the account is inserted directly, already confirmed).
--
-- Run:  npx supabase db query --remote --yes -f supabase/tests/partner_registration_smoke.sql
-- The error message "RESULTADO OK: 17 · FALLAS: 0" means every check passed.

do $$
declare
  v_admin uuid;
  v_partner uuid := gen_random_uuid();
  v_stranger uuid := gen_random_uuid();
  v_email text := 'prueba-socio-' || substr(md5(random()::text), 1, 10) || '@example.com';
  v_provider uuid;
  v_provider_b uuid;
  v_foreign_provider uuid;
  v_res text;
  v_json jsonb;
  v_n integer;
  v_ok integer := 0;
  v_fail integer := 0;
  v_log text := '';
begin
  select user_id into v_admin from public.user_roles where role = 'admin' order by user_id limit 1;
  if v_admin is null then
    raise exception 'RESULTADO: no hay ningún usuario admin para ejecutar la prueba';
  end if;
  select id into v_foreign_provider from public.providers order by created_at limit 1;

  -- ---------- 1. Admin registers the partner ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  insert into public.providers (trade_name, legal_name, partner_type, contact_name, email, phone, city, address, status, owner_id, country_code)
  values ('PRUEBA Hostal Test', 'PRUEBA Hostal Test SRL', 'hotel', 'Persona de Prueba', v_email, '+591 70000000', 'Sucre', 'Calle de prueba 123', 'approved', v_admin, 'BO')
  returning id into v_provider;
  v_ok := v_ok + 1; v_log := v_log || E'\nOK  1. El admin registra el socio (providers)';

  -- ---------- 2. Admin grants panel access ----------
  v_res := public.grant_partner_access(v_provider, upper(v_email));
  if v_res = 'invited' then v_ok := v_ok + 1; v_log := v_log || E'\nOK  2. Dar acceso al panel → invitación creada (' || v_res || ')';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 2. grant_partner_access devolvió ' || coalesce(v_res, 'null'); end if;

  select count(*) into v_n from public.partner_access_list() where provider_id = v_provider and email = v_email and not claimed;
  if v_n = 1 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  3. El admin ve el acceso como pendiente (email normalizado a minúsculas)';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 3. partner_access_list no muestra la invitación pendiente'; end if;

  begin
    perform public.grant_partner_access(v_provider, 'esto-no-es-un-email');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 4. Aceptó un email inválido';
  exception when others then
    if sqlerrm like '%invalid_email%' then v_ok := v_ok + 1; v_log := v_log || E'\nOK  4. Rechaza un email inválido';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 4. Error inesperado: ' || sqlerrm; end if;
  end;

  -- ---------- Someone who is not admin ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_stranger, 'role', 'authenticated')::text, true);
  begin
    perform public.grant_partner_access(v_provider, 'intruso@example.com');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 5. Un usuario sin rol admin pudo dar acceso';
  exception when others then
    if sqlerrm like '%not_allowed%' then v_ok := v_ok + 1; v_log := v_log || E'\nOK  5. Un usuario no admin no puede dar acceso al panel';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 5. Error inesperado: ' || sqlerrm; end if;
  end;
  select count(*) into v_n from public.providers where id = v_provider;
  if v_n = 0 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  6. Un usuario ajeno no ve los datos del socio (RLS)';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 6. Un usuario ajeno ve los datos del socio'; end if;

  -- ---------- 3. The partner creates its account ----------
  execute 'reset role';
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_partner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email, '', now(), '{"provider":"email"}', '{}', now(), now());

  select count(*) into v_n from public.provider_members where provider_id = v_provider and user_id = v_partner;
  if v_n = 1 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  7. Al crear la cuenta, queda vinculado al socio automáticamente';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 7. La cuenta nueva no quedó vinculada (provider_members)'; end if;

  select count(*) into v_n from public.user_roles where user_id = v_partner and role in ('provider_member', 'traveler');
  if v_n = 2 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  8. Recibe los roles provider_member y traveler';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 8. Roles esperados 2, encontrados ' || v_n; end if;

  select count(*) into v_n from public.partner_invites where email = v_email and claimed_by = v_partner and claimed_at is not null;
  if v_n = 1 then v_ok := v_ok + 1; v_log := v_log || E'\nOK  9. La invitación queda marcada como usada';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 9. La invitación no quedó marcada como usada'; end if;

  -- ---------- 4. The partner in /socios ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_partner, 'role', 'authenticated', 'email', v_email)::text, true);
  execute 'set local role authenticated';

  v_json := public.partner_me();
  if jsonb_array_length(v_json) = 1 and (v_json -> 0 ->> 'id')::uuid = v_provider then v_ok := v_ok + 1; v_log := v_log || E'\nOK 10. En /socios ve su negocio (partner_me)';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 10. partner_me devolvió ' || v_json::text; end if;

  begin
    insert into public.partner_listings (provider_id, kind, name, city_text) values (v_provider, 'hotel', 'PRUEBA Hostal Test', 'Sucre');
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 11. Puede empezar a cargar su alojamiento (borrador)';
  exception when others then
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 11. No pudo crear su alojamiento: ' || sqlerrm;
  end;

  if v_foreign_provider is not null then
    begin
      insert into public.partner_listings (provider_id, kind, name) values (v_foreign_provider, 'hotel', 'Intento sobre otro socio');
      v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 12. Pudo crear un alojamiento a nombre de OTRO socio';
    exception when others then
      v_ok := v_ok + 1; v_log := v_log || E'\nOK 12. No puede crear alojamientos a nombre de otro socio';
    end;
    select count(*) into v_n from public.partner_listings where provider_id <> v_provider;
    if v_n = 0 then v_ok := v_ok + 1; v_log := v_log || E'\nOK 13. No ve alojamientos de otros socios';
    else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 13. Ve ' || v_n || ' alojamientos de otros socios'; end if;
  end if;

  begin
    insert into public.partner_listings (provider_id, kind, name, status) values (v_provider, 'hotel', 'Intento publicado', 'approved');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 14. Pudo crear un alojamiento ya aprobado (sin revisión del admin)';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 14. No puede saltarse la revisión del admin (solo borradores)';
  end;

  begin
    perform public.grant_partner_access(v_provider, 'amigo@example.com');
    v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 15. El socio pudo dar acceso a otras personas';
  exception when others then
    v_ok := v_ok + 1; v_log := v_log || E'\nOK 15. El socio no puede dar acceso a otras personas';
  end;

  -- ---------- Existing account: access is linked at once ----------
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  insert into public.providers (trade_name, legal_name, partner_type, email, city, status, owner_id, country_code)
  values ('PRUEBA Agencia Test', 'PRUEBA Agencia Test', 'agency', v_email, 'Sucre', 'approved', v_admin, 'BO')
  returning id into v_provider_b;
  v_res := public.grant_partner_access(v_provider_b, v_email);
  if v_res = 'linked' then v_ok := v_ok + 1; v_log := v_log || E'\nOK 16. Si la persona ya tiene cuenta, el acceso se vincula al instante (linked)';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 16. Con cuenta existente devolvió ' || coalesce(v_res, 'null'); end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_partner, 'role', 'authenticated')::text, true);
  if jsonb_array_length(public.partner_me()) = 2 then v_ok := v_ok + 1; v_log := v_log || E'\nOK 17. Una misma cuenta puede gestionar dos socios';
  else v_fail := v_fail + 1; v_log := v_log || E'\nFALLA 17. partner_me no muestra los dos socios'; end if;

  execute 'reset role';
  -- Always roll back: nothing created above is kept.
  raise exception E'RESULTADO OK: % · FALLAS: % (todo revertido, nada guardado)%', v_ok, v_fail, v_log;
end;
$$;
