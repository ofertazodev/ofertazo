-- Hotel Mami Vilma: the hotel's own photos (authorized in ficha TRIPY001) replace the Wikimedia Commons photos of
-- Roboré used until now, and the Wikimedia photo credit is removed from the description in every language.
-- Photos stored in /public/partners/hotel-mami-vilma. Photos uploaded from admin (storage paths not starting with
-- external/wikimedia/) are kept. Safe to re-run.

delete from public.product_media m
using public.products p
where m.product_id = p.id and p.slug = 'hotel-mami-vilma-robore' and m.storage_path like 'external/wikimedia/%';

insert into public.product_media (product_id, storage_path, public_url, alt_text, sort_order)
select p.id, 'external/partners/hotel-mami-vilma/' || m.file, '/partners/hotel-mami-vilma/' || m.file, m.alt, m.ord
from public.products p
cross join (values
  ('01-entrada.jpg', 'Entrada del Hotel Mami Vilma con murales chiquitanos', 0),
  ('02-fachada-noche.jpg', 'Galería del hotel iluminada al atardecer', 1),
  ('03-habitacion-tres-camas.jpg', 'Habitación con tres camas, televisión y aire acondicionado', 2),
  ('04-habitacion-camas.jpg', 'Habitación con cama matrimonial y camas individuales', 3),
  ('05-desayuno.jpg', 'Desayuno servido en el comedor', 4),
  ('06-corredor-mural.jpg', 'Corredor con hamacas y mural chiquitano', 5),
  ('07-camas-detalle.jpg', 'Camas preparadas con toallas', 6),
  ('08-galeria-hamacas.jpg', 'Galería con hamacas y jardín', 7),
  ('09-bano.jpg', 'Baño privado con ducha', 8)
) as m(file, alt, ord)
where p.slug = 'hotel-mami-vilma-robore'
  and not exists (select 1 from public.product_media x where x.product_id = p.id and x.storage_path = 'external/partners/hotel-mami-vilma/' || m.file);

-- The photo credit is the last paragraph of each description ("Fotos de Roboré y alrededores (no del hotel): Ruditaly ...").
-- Matches both LF and CRLF line endings (the Spanish description was stored with CRLF).
update public.products p set
  description = regexp_replace(description, '\s+[^\r\n]*Ruditaly[^\r\n]*\s*$', ''),
  translations = (
    select coalesce(jsonb_object_agg(t.key,
      case when t.value ? 'description'
        then t.value || jsonb_build_object('description', regexp_replace(t.value ->> 'description', '\s+[^\r\n]*Ruditaly[^\r\n]*\s*$', ''))
        else t.value end), '{}'::jsonb)
    from jsonb_each(p.translations) t
  )
where p.slug = 'hotel-mami-vilma-robore';
