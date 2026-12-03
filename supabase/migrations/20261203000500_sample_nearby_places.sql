-- Sample listings (fictitious, is_sample): nearby places and a location note, like the real listings.
-- Real landmarks from OpenStreetMap; times from OSRM routes from each sample's pin (driving x1.3).
-- Only fills listings that have no nearby places yet. Safe to re-run.

update public.products
set nearby_places = $t$[{"mode": "walk", "minutes": 3, "name": "Plaza principal de Coroico"}, {"mode": "car", "minutes": 13, "name": "Yolosa: final del Camino de la Muerte"}, {"mode": "car", "minutes": 15, "name": "Senda Verde (refugio de animales)"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"A 3 min a pie de la plaza principal de Coroico"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Coroico main square", "Yolosa: end of the Death Road", "Senda Verde (animal refuge)"], "location_note": "A 3-min walk from Coroico's main square"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Place principale de Coroico", "Yolosa : fin de la Route de la Mort", "Senda Verde (refuge animalier)"], "location_note": "À 3 min à pied de la place principale de Coroico"}$t$::jsonb)
where slug = 'ejemplo-cabanas-coroico' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;

update public.products
set nearby_places = $t$[{"mode": "walk", "minutes": 3, "name": "Plaza principal de Samaipata"}, {"mode": "car", "minutes": 15, "name": "El Fuerte de Samaipata (Patrimonio de la Humanidad)"}, {"mode": "car", "minutes": 30, "name": "Cascadas de Las Cuevas"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"A 3 min a pie de la plaza de Samaipata"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Samaipata main square", "El Fuerte de Samaipata (World Heritage Site)", "Las Cuevas waterfalls"], "location_note": "A 3-min walk from Samaipata's main square"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Place principale de Samaipata", "El Fuerte de Samaipata (patrimoine mondial)", "Cascades de Las Cuevas"], "location_note": "À 3 min à pied de la place de Samaipata"}$t$::jsonb)
where slug = 'ejemplo-casa-piscina-samaipata' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;

update public.products
set nearby_places = $t$[{"mode": "car", "minutes": 4, "name": "Ventura Mall (centro comercial)"}, {"mode": "car", "minutes": 4, "name": "Monumento al Cristo Redentor"}, {"mode": "car", "minutes": 9, "name": "Plaza 24 de Septiembre y la Catedral"}, {"mode": "walk", "minutes": 16, "name": "Zona Equipetrol: restaurantes y vida nocturna"}, {"mode": "car", "minutes": 26, "name": "Aeropuerto Internacional Viru Viru"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"En Equipetrol, a 4 min en auto del Ventura Mall"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Ventura Mall (shopping center)", "Christ the Redeemer monument", "Plaza 24 de Septiembre and the Cathedral", "Equipetrol: restaurants and nightlife", "Viru Viru International Airport"], "location_note": "In Equipetrol, a 4-min drive from Ventura Mall"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Ventura Mall (centre commercial)", "Monument du Christ Rédempteur", "Place du 24-Septembre et la cathédrale", "Equipetrol : restaurants et vie nocturne", "Aéroport international Viru Viru"], "location_note": "À Equipetrol, à 4 min en voiture du Ventura Mall"}$t$::jsonb)
where slug = 'ejemplo-departamento-equipetrol' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;

update public.products
set nearby_places = $t$[{"mode": "walk", "minutes": 7, "name": "Plaza 2 de Febrero"}, {"mode": "walk", "minutes": 14, "name": "Mirador de la Cruz"}, {"mode": "car", "minutes": 9, "name": "Aeropuerto de Rurrenabaque"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"A 7 min a pie de la plaza de Rurrenabaque"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Plaza 2 de Febrero (main square)", "La Cruz viewpoint", "Rurrenabaque airport"], "location_note": "A 7-min walk from Rurrenabaque's main square"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Place du 2-Février (place principale)", "Belvédère de la Cruz", "Aéroport de Rurrenabaque"], "location_note": "À 7 min à pied de la place de Rurrenabaque"}$t$::jsonb)
where slug = 'ejemplo-ecolodge-rurrenabaque' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;

update public.products
set nearby_places = $t$[{"mode": "walk", "minutes": 2, "name": "Plaza 25 de Mayo"}, {"mode": "walk", "minutes": 2, "name": "Casa de la Libertad"}, {"mode": "walk", "minutes": 2, "name": "Catedral de Sucre"}, {"mode": "walk", "minutes": 7, "name": "Mercado Central"}, {"mode": "walk", "minutes": 15, "name": "Mirador de la Recoleta"}, {"mode": "car", "minutes": 17, "name": "Parque Cretácico (huellas de dinosaurio de Cal Orck'o)"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"A 2 min a pie de la Plaza 25 de Mayo"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Plaza 25 de Mayo (main square)", "Casa de la Libertad (House of Freedom)", "Sucre Cathedral", "Central Market", "La Recoleta viewpoint", "Cretaceous Park (Cal Orck'o dinosaur tracks)"], "location_note": "A 2-min walk from Plaza 25 de Mayo"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Place du 25-Mai (place principale)", "Casa de la Libertad (Maison de la Liberté)", "Cathédrale de Sucre", "Marché central", "Belvédère de la Recoleta", "Parc crétacé (empreintes de dinosaures de Cal Orck'o)"], "location_note": "À 2 min à pied de la place du 25-Mai"}$t$::jsonb)
where slug = 'ejemplo-hostal-centro-sucre' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;

update public.products
set nearby_places = $t$[{"mode": "walk", "minutes": 5, "name": "Mercado Central"}, {"mode": "walk", "minutes": 10, "name": "Plaza 25 de Mayo"}, {"mode": "walk", "minutes": 10, "name": "Casa de la Libertad"}, {"mode": "walk", "minutes": 12, "name": "Catedral de Sucre"}, {"mode": "walk", "minutes": 25, "name": "Mirador de la Recoleta"}, {"mode": "car", "minutes": 15, "name": "Parque Cretácico (huellas de dinosaurio de Cal Orck'o)"}]$t$::jsonb,
    location_note = coalesce(nullif(location_note, ''), $t$"A 10 min a pie de la Plaza 25 de Mayo"$t$),
    translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"nearby_names": ["Central Market", "Plaza 25 de Mayo (main square)", "Casa de la Libertad (House of Freedom)", "Sucre Cathedral", "La Recoleta viewpoint", "Cretaceous Park (Cal Orck'o dinosaur tracks)"], "location_note": "A 10-min walk from Plaza 25 de Mayo"}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"nearby_names": ["Marché central", "Place du 25-Mai (place principale)", "Casa de la Libertad (Maison de la Liberté)", "Cathédrale de Sucre", "Belvédère de la Recoleta", "Parc crétacé (empreintes de dinosaures de Cal Orck'o)"], "location_note": "À 10 min à pied de la place du 25-Mai"}$t$::jsonb)
where slug = 'ejemplo-hotel-boutique-sucre' and is_sample and coalesce(jsonb_array_length(nearby_places), 0) = 0;


-- The two samples that already had nearby places: their names and location note in English and French.
update public.products
set translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"location_note": "A 20-min drive from the town of Uyuni", "nearby_names": ["The salt flat's water mirror", "Colchani (salt handicrafts)", "Train Cemetery", "Incahuasi Island"]}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"location_note": "À 20 min en voiture du village d'Uyuni", "nearby_names": ["Le miroir d'eau du salar", "Colchani (artisanat du sel)", "Cimetière de trains", "Île Incahuasi"]}$t$::jsonb)
where slug = 'ejemplo-glamping-salar-uyuni' and is_sample;
update public.products
set translations = coalesce(translations, '{}'::jsonb) || jsonb_build_object('en', coalesce(translations -> 'en', '{}'::jsonb) || $t${"location_note": "A 25-min drive from the historic center", "nearby_names": ["Green Line cable car", "Calle 21 in Calacoto (cafés and restaurants)", "Valle de la Luna (Moon Valley)", "Plaza Murillo and the historic center", "Killi Killi viewpoint"]}$t$::jsonb) || jsonb_build_object('fr', coalesce(translations -> 'fr', '{}'::jsonb) || $t${"location_note": "À 25 min en voiture du centre historique", "nearby_names": ["Téléphérique Ligne verte", "Calle 21 de Calacoto (cafés et restaurants)", "Vallée de la Lune", "Place Murillo et centre historique", "Belvédère Killi Killi"]}$t$::jsonb)
where slug = 'ejemplo-hotel-vista-illimani' and is_sample;
