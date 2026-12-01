-- Departamento en Santa Cruz Equipetrol: partner from the hotel information sheet (ficha TRIPY003, 12/11/2026).
-- Created as an UNPUBLISHED DRAFT (product and offer is_published = false): several cells of the sheet were received
-- truncated (full description, accessibility, check-in instructions, services) and the cancellation policy, the
-- negotiated Tripya rate and the commission are empty. Complete them in admin → Ofertas and publish from there.
-- Only information confirmed in the sheet is used. Photos authorized by the owner, stored in
-- /public/partners/departamento-equipetrol. "Documentos verificados" is empty in the sheet, so verified_at stays null
-- (no "Verificado" badge) until the documents are checked.
-- Coordinates decoded from the sheet's Plus Code 7RP9+PVF (Santa Cruz de la Sierra) = 57JR7RP9+PVF.

-- Partner (owned by the first admin, like the other partners created from the panel).
insert into public.providers (owner_id, legal_name, trade_name, email, phone, partner_type, contact_name, city, address, country_code, status, notes)
select r.user_id, 'Departamento en Santa Cruz Equipetrol', 'Departamento en Santa Cruz Equipetrol', 'adriana_arce_1994@hotmail.com',
  '+44 7449 046202', 'owner', 'Adriana Arce (esposa del dueño)', 'Santa Cruz de la Sierra', 'Zona norte de Santa Cruz de la Sierra (Plus Code 7RP9+PVF)', 'BO', 'approved',
  'Ficha TRIPY003 (recopilada el 12/11/2026, estado: pendiente). Última verificación el 12/11/2026 por Aracely Mealla Lerma; fotos recibidas y autorización de uso confirmada; documentos sin verificar. Teléfono y WhatsApp con prefijo del Reino Unido (+44). Idiomas: español e inglés. Anunciado también en Airbnb (enlace cortado en la ficha). Sin redes sociales. Pendiente: razón social, dirección exacta, tarifa negociada con Tripya, comisión, política de cancelación, descripción completa, instrucciones de llegada autónoma y verificación de documentos.'
from public.user_roles r
where r.role = 'admin' and not exists (select 1 from public.providers where trade_name = 'Departamento en Santa Cruz Equipetrol')
order by r.user_id
limit 1;

with ins as (
  insert into public.products (provider_id, destination_id, type, slug, title, description, currency_code, base_price_minor, includes,
    property_type, pricing_unit, capacity_max, min_nights, amenities, booking_conditions, cancellation_policy, check_in_time, check_out_time,
    address, latitude, longitude, google_maps_url, restrictions, location_note, nearby_places, room_options, is_published, is_sample)
  select pv.id, d.id, 'accommodation'::public.product_type, 'departamento-equipetrol-santa-cruz', 'Departamento en Santa Cruz Equipetrol',
'¡Tu escapada perfecta en Santa Cruz comienza aquí! Un departamento completo de 2 dormitorios para hasta 5 personas, dentro de un condominio con piscina, jacuzzi, gimnasio y áreas verdes para relajarte durante tu estadía.

El departamento tiene sala con sofá y televisión, comedor para cuatro, cocina totalmente equipada con refrigerador, microondas y cocina a gas, baño con ducha y aire acondicionado frío y caliente. El Wi-Fi está incluido. Es ideal para parejas, viajeros que van solos, familias pequeñas y viajes de negocios.

Está en la zona norte de Santa Cruz de la Sierra, con restaurantes, supermercados y farmacias cerca, y a unos 21 minutos en auto del aeropuerto Viru Viru. El estacionamiento dentro del condominio es gratuito.',
    'BOB', 30000,
    array['Departamento completo para ti', 'Acceso a la piscina, el jacuzzi y el gimnasio del condominio', 'Cocina totalmente equipada', 'Estacionamiento gratuito en el condominio', 'Seguridad del condominio 24/7']::text[],
    'apartment', 'per_night', 5, 1, array['wifi', 'pool', 'parking', 'air_conditioning', 'heating', 'kitchen', 'garden']::text[],
    'Te confirmamos la disponibilidad con el anfitrión antes del pago. El precio es por noche por todo el departamento. Pagos en efectivo, QR o transferencia bancaria. No hay impuestos adicionales. La lavandería con lavadora y secadora tiene un costo adicional. Llegada autónoma. El departamento no tiene equipamiento para bebés.',
    '', '15:00', '11:00',
    'Zona norte de Santa Cruz de la Sierra', -17.713187, -63.180328, 'https://www.google.com/maps/search/?api=1&query=-17.713187%2C-63.180328',
    array['Mascotas solo previa consulta con el anfitrión', 'El departamento está en un tercer piso']::text[],
    'En la zona norte de Santa Cruz de la Sierra, a 21 min en auto del aeropuerto Viru Viru',
    '[{"name": "Aeropuerto Internacional Viru Viru", "minutes": 21, "mode": "car"}]'::jsonb,
    '[]'::jsonb,
    false, false
  from public.providers pv
  join public.destinations d on d.slug = 'santa-cruz'
  where pv.trade_name = 'Departamento en Santa Cruz Equipetrol'
  on conflict (slug) do nothing
  returning id
), media as (
  insert into public.product_media (product_id, storage_path, public_url, alt_text, sort_order)
  select ins.id, 'external/partners/departamento-equipetrol/' || m.file, '/partners/departamento-equipetrol/' || m.file, m.alt, m.ord from ins cross join (values
    ('01-piscina.jpg', 'Piscina del condominio rodeada de palmeras', 0),
    ('02-sala-comedor.jpg', 'Sala y comedor con televisión y aire acondicionado', 1),
    ('03-dormitorio-principal.jpg', 'Dormitorio principal con cama matrimonial y aire acondicionado', 2),
    ('04-dormitorio-principal-2.jpg', 'Dormitorio con cama matrimonial y armario', 3),
    ('05-dormitorio-simple.jpg', 'Dormitorio con cama simple', 4),
    ('06-cocina-comedor.jpg', 'Comedor para cuatro y cocina equipada', 5),
    ('07-cocina.jpg', 'Cocina con refrigerador, microondas y cocina a gas', 6),
    ('08-bano.jpg', 'Baño con ducha', 7),
    ('09-camastros-piscina.jpg', 'Camastros junto a la piscina del condominio', 8)
  ) as m(file, alt, ord)
  returning product_id
)
insert into public.offers (product_id, kind, title, original_price_minor, promotional_price_minor, currency_code, starts_at, ends_at, featured, is_published)
select ins.id, 'normal'::public.offer_kind, 'Departamento en Santa Cruz Equipetrol', 30000, 30000, 'BOB', now(), null, false, false
from ins;
