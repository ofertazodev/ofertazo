-- Hotel Asiri (Tarija): partner from the hotel information sheet (ficha TRIPY002, 03/11/2026, verified 06/11/2026).
-- Created as an UNPUBLISHED DRAFT (product and offer is_published = false): the sheet was received with truncated
-- cells, so the double and triple room prices, the Tripya rate, the full cancellation policy, the coordinates and the
-- check-in time are still missing. Complete them in admin → Ofertas and publish from there.
-- Only information confirmed in the sheet is used. Photos authorized by the hotel, stored in /public/partners/hotel-asiri.

-- Partner (owned by the first admin, like the other partners created from the panel).
insert into public.providers (owner_id, legal_name, trade_name, email, phone, partner_type, contact_name, city, address, country_code, status, notes)
select r.user_id, 'Hotel Asiri', 'Hotel Asiri', 'hotel-asiri@pendiente.invalid', '+591 70560610', 'hotel',
  'Diego Chávez (comercial)', 'Tarija', 'Avenida Domingo Paz N.º 663, Tarija', 'BO', 'approved',
  'Ficha TRIPY002 (recopilada el 03/11/2026). Verificada el 06/11/2026 por Aracely Mealla Lerma: documentos verificados, fotos y logo recibidos, autorización de uso de fotos confirmada. WhatsApp: 70560610. 3 estrellas según el directorio turístico de Tarija (pendiente de confirmar). 24 habitaciones, capacidad 46 huéspedes. Pendiente: razón social, email de reservas, tarifa negociada con Tripya, comisión, precios de las habitaciones doble y triple, política de cancelación completa, coordenadas GPS y horario de check-in (la ficha dice «de 08:30 a 12:00»).'
from public.user_roles r
where r.role = 'admin' and not exists (select 1 from public.providers where trade_name = 'Hotel Asiri')
order by r.user_id
limit 1;

with ins as (
  insert into public.products (provider_id, destination_id, type, slug, title, description, currency_code, base_price_minor, includes,
    property_type, pricing_unit, capacity_max, min_nights, amenities, booking_conditions, cancellation_policy, check_out_time, reception_hours,
    address, google_maps_url, verified_at, verification_summary, restrictions, location_note, nearby_places, room_options, is_published, is_sample)
  select pv.id, d.id, 'accommodation'::public.product_type, 'hotel-asiri-tarija', 'Hotel Asiri',
'El Hotel Asiri está en la Avenida Domingo Paz, en el centro de Tarija, a unos 3 minutos a pie de la Iglesia de San Juan. Es un hotel de 24 habitaciones pensado para parejas, viajeros que van solos, familias pequeñas y viajes de negocios.

El día empieza con un desayuno buffet incluido en el comedor del hotel, que se abre a una terraza con vista a la ciudad y a los cerros. Las habitaciones tienen baño privado y aire acondicionado frío y caliente, y el Wi-Fi está incluido durante toda la estadía.

El hotel tiene ascensor, consigna de equipaje, sala de reuniones y garaje. Desde aquí puedes recorrer a pie el centro histórico, la Casa Dorada y las iglesias patrimoniales de Tarija.',
    'BOB', 19000,
    array['Desayuno buffet', 'Uso del ascensor', 'Consigna de equipaje']::text[],
    'hotel', 'per_night', 2, 1, array['wifi', 'breakfast', 'parking', 'air_conditioning', 'heating']::text[],
    'Te confirmamos la disponibilidad con el hotel antes del pago. Pagos en efectivo, QR o transferencia bancaria. No hay impuestos adicionales. El garaje tiene un costo adicional de Bs 30. El hotel no tiene equipamiento para bebés.',
    '', '11:00', '07:00 – 23:59',
    'Avenida Domingo Paz N.º 663, Tarija', 'https://www.google.com/maps/search/?api=1&query=Hotel+Asiri%2C+Avenida+Domingo+Paz+663%2C+Tarija',
    '2026-11-06T12:00:00Z', 'Información y documentos del alojamiento verificados por el equipo Tripya el 06/11/2026.',
    array['Mascotas solo previa consulta con el hotel']::text[],
    'En el centro de Tarija, a 3 min a pie de la Iglesia de San Juan',
    '[{"name": "Iglesia de San Juan", "minutes": 3, "mode": "walk"}]'::jsonb,
    -- Public rates from the sheet: single Bs 190, double bed (matrimonial) Bs 270. Double and triple rooms are added when their prices arrive.
    '[{"id": "simple", "name": "Habitación simple", "description": "Para una persona que viaja sola.", "image_url": null, "features": ["Baño privado", "Aire acondicionado frío y caliente", "Wi-Fi"], "beds": null, "size_m2": null, "max_guests": 1, "supplement_minor": 0},
      {"id": "matrimonial", "name": "Habitación matrimonial", "description": "Con cama matrimonial, ideal para parejas.", "image_url": "/partners/hotel-asiri/04-habitacion-matrimonial-balcon.jpg", "features": ["Baño privado", "Aire acondicionado frío y caliente", "Wi-Fi"], "beds": "1 cama matrimonial", "size_m2": null, "max_guests": 2, "supplement_minor": 8000}]'::jsonb,
    false, false
  from public.providers pv
  join public.destinations d on d.slug = 'tarija'
  where pv.trade_name = 'Hotel Asiri'
  on conflict (slug) do nothing
  returning id
), media as (
  insert into public.product_media (product_id, storage_path, public_url, alt_text, sort_order)
  select ins.id, 'external/partners/hotel-asiri/' || m.file, '/partners/hotel-asiri/' || m.file, m.alt, m.ord from ins cross join (values
    ('01-recepcion.jpg', 'Recepción del Hotel Asiri', 0),
    ('02-terraza-vista.jpg', 'Terraza con vista a Tarija y los cerros', 1),
    ('03-fachada.jpg', 'Fachada del Hotel Asiri en la Avenida Domingo Paz', 2),
    ('04-habitacion-matrimonial-balcon.jpg', 'Habitación matrimonial con balcón', 3),
    ('05-habitacion-doble.jpg', 'Habitación con cama matrimonial y cama simple', 4),
    ('06-habitacion-triple.jpg', 'Habitación con tres camas', 5),
    ('07-comedor-terraza.jpg', 'Comedor con salida a la terraza', 6),
    ('08-balcon-avenida.jpg', 'Vista desde el balcón a la avenida', 7),
    ('09-lobby.jpg', 'Lobby del hotel', 8),
    ('10-habitacion-matrimonial.jpg', 'Habitación matrimonial', 9),
    ('11-habitacion-matrimonial-2.jpg', 'Habitación matrimonial', 10),
    ('12-habitacion-doble-2.jpg', 'Habitación con cama matrimonial y cama simple', 11),
    ('13-habitacion-armario.jpg', 'Habitación con armario', 12),
    ('14-comedor-desayuno.jpg', 'Comedor del desayuno', 13),
    ('15-comedor.jpg', 'Comedor', 14),
    ('16-comedor-cocina.jpg', 'Comedor y cocina', 15),
    ('17-ascensor-patio.jpg', 'Ascensor y patio interior', 16),
    ('18-pasillo.jpg', 'Pasillo de las habitaciones', 17),
    ('19-sala-reuniones.jpg', 'Sala de reuniones', 18),
    ('20-bano.jpg', 'Baño privado', 19)
  ) as m(file, alt, ord)
  returning product_id
)
insert into public.offers (product_id, kind, title, original_price_minor, promotional_price_minor, currency_code, starts_at, ends_at, featured, is_published)
select ins.id, 'normal'::public.offer_kind, 'Hotel Asiri', 19000, 19000, 'BOB', now(), null, false, false
from ins;
