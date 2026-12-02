-- Mark Departamento Equipetrol (Santa Cruz) as verified by Tripya, like
-- Hotel Asiri and Hotel Mami Vilma. Safe to re-run: keeps an existing date.
update public.products
set verified_at = coalesce(verified_at, '2026-12-02 12:00:00+00'),
    verification_summary = coalesce(nullif(verification_summary, ''),
      'Información y documentos del alojamiento verificados por el equipo Tripya el 02/12/2026.')
where slug = 'departamento-equipetrol-santa-cruz';
