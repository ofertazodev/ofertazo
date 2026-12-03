-- Departamento Equipetrol (Santa Cruz): show "Antes Bs 350 · ahora Bs 300" per night,
-- like the sample listings. Only the original (before) price changes; the price paid stays Bs 300.
update public.offers o
set original_price_minor = 35000
from public.products p
where o.product_id = p.id
  and p.slug = 'departamento-equipetrol-santa-cruz'
  and o.promotional_price_minor = 30000
  and o.original_price_minor < 35000;
