# Decisiones arquitectónicas

Registro de decisiones de Ofertazo Travel.

## ADR-0001: Inicio del registro

- **Estado:** aceptada
- **Contexto:** el proyecto comienza con una fase documental antes de implementar código.
- **Decisión:** mantener las decisiones relevantes en este archivo y respetar `CLAUDE.md` como fuente de decisiones ya tomadas.

## ADR-0002: Idiomas con rutas por locale y diccionarios propios

- **Estado:** aceptada (2026-10-05)
- **Contexto:** el sitio debe estar en español, inglés y francés, y más adelante en portugués.
- **Decisión:** las rutas públicas cuelgan de `/[locale]` (`/es`, `/en`, `/fr`). El middleware redirige según la cookie `NEXT_LOCALE` o el idioma del navegador. Los textos de la interfaz viven en `src/i18n/dictionaries/*.ts`: `es.ts` es la referencia y TypeScript obliga a que los demás idiomas tengan las mismas claves. El contenido de las ofertas se traduce con `products.translations` (jsonb) y, si falta la traducción, se muestra en español. No se instaló `next-intl`: con tres idiomas y sin pluralización compleja, un diccionario tipado es suficiente y no añade dependencias.
- **Añadir un idioma:** agregarlo en `src/i18n/config.ts` y crear `dictionaries/<código>.ts`.

## ADR-0003: Reservas como solicitudes creadas por una función SQL

- **Estado:** aceptada (2026-10-05)
- **Contexto:** la mayoría de las visitas llegan desde TikTok o Instagram en el móvil; obligar a crear una cuenta para reservar reduce las reservas.
- **Decisión:** se puede reservar sin cuenta. `create_booking_request()` (`security definer`) valida, calcula el precio con los datos de la base, controla los cupos con `FOR UPDATE` y devuelve un código `OFZ-XXXXXX`. `bookings.traveler_id` pasa a ser opcional. Se eliminaron las políticas que permitían a un viajero insertar reservas o cambiar su estado.
- **Pendiente:** `inventory_holds` por fecha cuando haya inventario diario real. Por ahora: rango de fechas disponibles por producto + cupos por oferta.

## ADR-0004: Destinos canónicos

- **Estado:** aceptada (2026-10-05)
- **Decisión:** las ciudades (Tarija, Uyuni, La Paz, Santa Cruz, Sucre, Potosí, Oruro, Cochabamba) son destinos fijos con su propia página. La ubicación exacta (dirección y coordenadas) pasa a `products`. El admin ya no crea un destino por cada oferta.

## ADR-0005: Modelo de cobro pendiente

- **Estado:** pendiente de decisión del negocio
- **Contexto:** CLAUDE.md define a Ofertazo como merchant of record (cobra el total y paga al proveedor). Se está evaluando un modelo más simple para el piloto: anticipo o comisión cobrados por Ofertazo y el resto pagado en el alojamiento.
- **Situación actual:** el flujo de reserva termina en estado `pending`. El equipo confirma la disponibilidad, pasa la reserva a `awaiting_payment`, envía las instrucciones de pago por WhatsApp o email y marca `paid` y luego `confirmed` desde el admin. No se integra ningún medio de pago hasta decidir el modelo. La comisión se guarda en 0.

## ADR-0006: Lista de primeros viajeros, habitaciones e itinerarios

- **Estado:** aceptada (2026-10-28)
- **Contexto:** para el lanzamiento se necesita una base de interesados (nombre, email, WhatsApp, destino de interés y una pregunta de intención). Además, las ofertas deben mostrar tipos de habitación con suplemento, niños y bebés, restricciones, beneficios negociados, lugares cercanos e itinerarios con mapa.
- **Decisión:** `waitlist_signups` con RLS (solo admins leen y borran) y alta únicamente por la función `join_waitlist()` (`security definer`, valida y deduplica por email). Las habitaciones (`room_options`), lugares cercanos (`nearby_places`) e itinerario (`itinerary`) se guardan como jsonb en `products`, igual que `extras`: hoy no hay inventario por habitación y así el admin los edita junto a la oferta. El suplemento de habitación lo calcula `create_booking_request()` en el servidor y queda copiado en `booking_items.room_option`. Los niños cuentan para la capacidad y el precio por persona; los bebés no.
- **Pendiente:** cuando exista inventario diario por tipo de habitación, pasar `room_options` a la tabla `room_types` del modelo completo.
- **Idiomas:** se añaden portugués, alemán, chino, japonés y coreano a la interfaz. Los textos legales en esos idiomas muestran la versión en inglés hasta tener una traducción revisada.

## ADR-0007: Panel de socios (/socios) con propuestas que solo el admin publica

- **Estado:** aceptada (2026-11-01)
- **Contexto:** hoteles, dueños de departamentos y empresas de turismo necesitan cargar sus alojamientos o paquetes (con habitaciones por piso y fotos) y ofrecernos un precio. El negocio exige que **ningún socio publique nada**: todo lo que envían es una propuesta que Tripya acepta, negocia o rechaza.
- **Decisión:**
  - Los socios trabajan en tablas propias de borrador (`partner_listings`, `partner_units`, `partner_media`) y envían precios con `submit_partner_proposal()` (`partner_proposals` + `partner_proposal_items`).
  - La negociación es un chat por propuesta (`partner_messages`, Realtime).
  - Solo `publish_partner_proposal()`, exclusiva del admin, crea el producto y la oferta públicos. Las fotos viven en el bucket privado `partner-media` y el admin las copia a `offer-media` al publicar.
  - El acceso es por invitación: `grant_partner_access()` registra el email y `handle_new_user` lo vincula al crear la cuenta.
  - Los estados son enums con transiciones validadas por trigger y solo cambian dentro de esas funciones.
- **Consecuencia:** las políticas de escritura de `products`, `offers`, `product_media` e `inventory_units` pasan a ser solo del admin (antes un miembro del socio podía escribirlas), y los socios ya no leen `providers` directamente (contiene notas internas): usan `partner_me()`.
- **Pendiente:** inventario diario por habitación a partir de `partner_units`; notificar por email o WhatsApp cuando haya mensajes nuevos.

## ADR-0008: Mis viajes y ticket de reserva

- **Estado:** aceptada (2026-11-04)
- **Contexto:** el viajero solo podía consultar una reserva a la vez con código y email. Necesita ver todas sus reservas, su historial y un ticket para presentar al llegar.
- **Decisión:**
  - `get_my_bookings()` (`security definer`) lista las reservas de la cuenta y las hechas sin cuenta con el mismo email. Estas últimas exigen email confirmado, para que nadie lea reservas ajenas registrándose con otra dirección. Por eso la confirmación de email debe seguir activa en Supabase Auth.
  - El QR del ticket contiene solo el código de reserva. No es un QR de pago.
  - El QR se genera con `uqr` (sin dependencias, licencia MIT), porque escribir un codificador propio no se justifica.
  - «Descargar PDF» usa Guardar como PDF del navegador con una hoja de impresión, sin librería de PDF.
- **Consecuencia:** el ticket no prueba por sí solo que una reserva sea válida. El alojamiento debe comprobar el código con Tripya.

## ADR-0009: Panel de socios como herramienta de gestión, con contraofertas

- **Estado:** aceptada (2026-12-03)
- **Contexto:** los socios (dueños de hoteles o de varios departamentos) quieren administrar todas sus propiedades en Tripya aunque no estén publicadas. Desde ahí eligen qué ofrecer y a qué precio. Tripya negocia: acepta el precio, hace una contraoferta concreta («te lo pago a Bs 80») o rechaza. Solo se publica lo que ambos aceptaron.
- **Decisión:**
  - Cada habitación o departamento (`partner_units`) guarda el precio normal del socio (`regular_price_minor`), si está disponible (`is_available`) y, en departamentos, dormitorios y baños.
  - El precio y la disponibilidad son datos de gestión: el socio los cambia en cualquier momento, también durante la revisión o tras publicar, con `set_partner_unit_inventory()`. El resto de datos sigue bloqueado mientras Tripya revisa.
  - Contraoferta estructurada: `counter_partner_proposal()` (solo admin) guarda un precio por ítem en `counter_price_minor` y deja un mensaje en el chat. El socio la acepta con un clic con `accept_partner_counter()`: el precio queda fijado en `agreed_price_minor` y el estado pasa a `accepted` («trato hecho, por publicar»). Si no le conviene, responde con una nueva propuesta, que reemplaza a la anterior.
  - `publish_partner_proposal()` publica con los precios acordados. Si el admin acepta el precio del socio, ese pasa a ser el acordado. La regla de siempre se mantiene: solo el admin publica.
  - Al publicar también se aceptan fotos con URL `http://127.0.0.1` o `http://localhost`, para poder probar el flujo completo con Supabase local. La función sigue siendo exclusiva del admin.
  - No se crearon tablas ni estados nuevos. Se añadieron columnas a las tablas del ADR-0007, y quién aceptó queda en `partner_proposals.accepted_by`.
- **Consecuencia:** la disponibilidad del socio todavía no bloquea reservas en la página pública. Es información para el socio y para Tripya, igual que el inventario diario pendiente del ADR-0007.
- **Pruebas:** `supabase/tests/partner_negotiation_smoke.sql` (12 comprobaciones, siempre revertidas).
