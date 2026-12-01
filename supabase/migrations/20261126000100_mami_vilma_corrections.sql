-- Recovered verbatim from production (supabase_migrations.schema_migrations) on 2026-12-01:
-- this migration was applied to production but never committed to the repository.

-- Hotel Mami Vilma: corrections from the hotel's review of its page (26/11/2026).
--  1. products.reception_hours: the reception desk hours are shown in "Detalles", not as a house rule.
--  2. products.recommendations: "what to bring" list (sunscreen, repellent...) shown in its own section.
--  3. Mami Vilma: no restaurant (amenity and description), reception moved to details, "no cots" removed,
--     three new house rules (no alcohol, no smoking in the rooms, no barbecues) and the hotel's recommendations.

alter table public.products
  add column if not exists reception_hours text,
  add column if not exists recommendations text[] not null default '{}'
;
comment on column public.products.reception_hours is 'Opening hours of the reception desk, e.g. "06:00 – 23:00". Shown in the offer details.'
;
comment on column public.products.recommendations is 'What the traveler should bring or prepare (sunscreen, repellent...). Translated in translations.<locale>.recommendations.'
;
update public.products
set amenities = array_remove(amenities, 'restaurant'),
  description = replace(description, 'además de restaurante, cocina equipada', 'además de cocina equipada'),
  reception_hours = '06:00 – 23:00',
  restrictions = array['Se admiten mascotas pequeñas; para mascotas grandes se pide una garantía (consúltanos)', 'Algunas habitaciones tienen dos escalones y no hay rampas', 'El hotel no se responsabiliza por objetos de valor no declarados', 'Prohibido el consumo de bebidas alcohólicas', 'Prohibido fumar en las habitaciones', 'Prohibido hacer churrascos']::text[],
  recommendations = array['Revisión mecánica de tu vehículo antes de viajar', 'Protector solar y crema para la piel', 'Repelente', 'Traje de baño', 'Zapatos cómodos o deportivos', 'Toallas para usar fuera del hotel', 'Bebidas hidratantes para los paseos']::text[],
  translations = coalesce(translations, '{}'::jsonb)
    || jsonb_build_object('en', coalesce(translations->'en', '{}'::jsonb) || '{"restrictions": ["Small pets are welcome; large pets require a deposit (ask us)", "Some rooms have two steps and there are no ramps", "The hotel is not responsible for undeclared valuables", "No alcoholic drinks", "No smoking in the rooms", "No barbecues"], "recommendations": ["Have your vehicle serviced before the trip", "Sunscreen and skin cream", "Insect repellent", "Swimsuit", "Comfortable shoes or trainers", "Towels to use outside the hotel", "Hydrating drinks for the outings"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'en'->>'description', 'plus a restaurant, a fully equipped kitchen', 'plus a fully equipped kitchen')))
    || jsonb_build_object('fr', coalesce(translations->'fr', '{}'::jsonb) || '{"restrictions": ["Petits animaux acceptés ; pour les grands animaux, une caution est demandée (renseigne-toi)", "Certaines chambres ont deux marches et il n''y a pas de rampe", "L''hôtel n''est pas responsable des objets de valeur non déclarés", "Consommation de boissons alcoolisées interdite", "Interdit de fumer dans les chambres", "Barbecues interdits"], "recommendations": ["Faire réviser ton véhicule avant le voyage", "Crème solaire et crème pour la peau", "Anti-moustiques", "Maillot de bain", "Chaussures confortables ou de sport", "Serviettes pour l''extérieur de l''hôtel", "Boissons hydratantes pour les excursions"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'fr'->>'description', 'ainsi qu''un restaurant, une cuisine équipée', 'ainsi qu''une cuisine équipée')))
    || jsonb_build_object('pt', coalesce(translations->'pt', '{}'::jsonb) || '{"restrictions": ["Animais de pequeno porte são aceitos; para animais grandes é pedida uma garantia (consulte-nos)", "Alguns quartos têm dois degraus e não há rampas", "O hotel não se responsabiliza por objetos de valor não declarados", "Proibido o consumo de bebidas alcoólicas", "Proibido fumar nos quartos", "Proibido fazer churrasco"], "recommendations": ["Revisão mecânica do seu veículo antes da viagem", "Protetor solar e creme para a pele", "Repelente", "Roupa de banho", "Sapatos confortáveis ou tênis", "Toalhas para usar fora do hotel", "Bebidas hidratantes para os passeios"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'pt'->>'description', 'além de restaurante, cozinha equipada', 'além de cozinha equipada')))
    || jsonb_build_object('de', coalesce(translations->'de', '{}'::jsonb) || '{"restrictions": ["Kleine Haustiere sind erlaubt; für große Haustiere wird eine Kaution verlangt (frag uns)", "Einige Zimmer haben zwei Stufen, es gibt keine Rampen", "Das Hotel haftet nicht für nicht angemeldete Wertgegenstände", "Kein Alkoholkonsum", "Rauchen in den Zimmern verboten", "Grillen verboten"], "recommendations": ["Lass dein Fahrzeug vor der Reise durchsehen", "Sonnenschutz und Hautcreme", "Insektenschutz", "Badesachen", "Bequeme Schuhe oder Sportschuhe", "Handtücher für außerhalb des Hotels", "Erfrischende Getränke für die Ausflüge"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'de'->>'description', 'dazu ein Restaurant, eine voll ausgestattete Küche', 'dazu eine voll ausgestattete Küche')))
    || jsonb_build_object('zh', coalesce(translations->'zh', '{}'::jsonb) || '{"restrictions": ["可携带小型宠物；大型宠物需支付押金（请咨询我们）", "部分房间需上两级台阶，无无障碍坡道", "酒店不对未申报的贵重物品负责", "禁止饮酒", "客房内禁止吸烟", "禁止烧烤"], "recommendations": ["出发前检修您的车辆", "防晒霜和护肤霜", "驱蚊液", "泳衣", "舒适的鞋子或运动鞋", "酒店外使用的毛巾", "出游时携带补水饮料"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'zh'->>'description', '还设有餐厅、设备齐全的厨房', '还设有设备齐全的厨房')))
    || jsonb_build_object('ja', coalesce(translations->'ja', '{}'::jsonb) || '{"restrictions": ["小型のペットは同伴可。大型のペットはデポジットが必要です（お問い合わせください）", "一部の客室は 2 段の段差があり、スロープはありません", "申告されていない貴重品について、ホテルは責任を負いません", "飲酒は禁止です", "客室内は禁煙です", "バーベキューは禁止です"], "recommendations": ["出発前に車両の点検を", "日焼け止めとスキンクリーム", "虫よけ", "水着", "歩きやすい靴やスニーカー", "ホテル外で使うタオル", "散策用の水分補給ドリンク"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'ja'->>'description', 'ほか、レストラン、設備の整ったキッチン', 'ほか、設備の整ったキッチン')))
    || jsonb_build_object('ko', coalesce(translations->'ko', '{}'::jsonb) || '{"restrictions": ["소형 반려동물은 동반 가능하며, 대형 반려동물은 보증금이 필요해요(문의해 주세요)", "일부 객실은 계단 두 칸이 있고 경사로는 없어요", "신고하지 않은 귀중품에 대해 호텔은 책임지지 않아요", "음주 금지", "객실 내 흡연 금지", "바비큐 금지"], "recommendations": ["출발 전 차량 정비 점검", "자외선 차단제와 피부 크림", "벌레 퇴치제", "수영복", "편한 신발이나 운동화", "호텔 밖에서 쓸 수건", "나들이용 수분 보충 음료"]}'::jsonb
         || jsonb_build_object('description', replace(translations->'ko'->>'description', '레스토랑, 설비를 갖춘 주방', '설비를 갖춘 주방')))
where slug = 'hotel-mami-vilma-robore'
;
