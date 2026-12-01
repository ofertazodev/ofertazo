-- Offer page corrections (PDF "Correcciones Tripya Hotel Mami Vilma", 30/11/2026):
--  1. products.reception_hours: reception opening hours, shown in "Detalles" (it used to be written as a restriction).
--  2. products.recommendations: "Recomendaciones" section (what to bring or prepare). Translatable like perks:
--     translations.<locale>.recommendations replaces the Spanish list.
--  3. Hotel Mami Vilma: no restaurant (removed from services and description), reception hours moved to Detalles,
--     the baby equipment note moved to the booking conditions, new restrictions and the hotel's recommendations.

alter table public.products
  add column if not exists reception_hours text,
  add column if not exists recommendations text[] not null default '{}';

-- Production already received these columns and the Mami Vilma data on 27/11/2026 from changes that never reached
-- the repository. Everything below is safe to run there: it only fills what is missing.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_reception_hours_length') then
    alter table public.products
      add constraint products_reception_hours_length check (reception_hours is null or length(reception_hours) <= 60);
  end if;
end;
$$;

comment on column public.products.reception_hours is 'Reception opening hours shown in Detalles, e.g. "06:00 – 23:00".';
comment on column public.products.recommendations is 'What the traveler should bring or prepare (sunscreen, repellent...). Shown as "Recomendaciones".';

-- The hotel has no restaurant: remove it from the services and from the description in every language.
update public.products set
  amenities = array_remove(amenities, 'restaurant'),
  description = replace(description, 'además de restaurante, cocina equipada', 'además de cocina equipada'),
  translations = replace(replace(replace(replace(replace(replace(replace(translations::text,
    'plus a restaurant, a fully equipped kitchen', 'plus a fully equipped kitchen'),
    'ainsi qu''un restaurant, une cuisine équipée', 'ainsi qu''une cuisine équipée'),
    'além de restaurante, cozinha equipada', 'além de cozinha equipada'),
    'dazu ein Restaurant, eine voll ausgestattete Küche', 'dazu eine voll ausgestattete Küche'),
    '还设有餐厅、设备齐全的厨房', '还设有设备齐全的厨房'),
    'レストラン、設備の整ったキッチン', '設備の整ったキッチン'),
    '레스토랑, 설비를 갖춘 주방', '설비를 갖춘 주방')::jsonb
where slug = 'hotel-mami-vilma-robore';

-- Restrictions, recommendations, reception hours and the baby note (runs once: reception_hours is new).
update public.products p set
  reception_hours = '06:00 – 23:00',
  restrictions = array[
    'Se admiten mascotas pequeñas; para mascotas grandes se pide una garantía (consúltanos)',
    'Algunas habitaciones tienen dos escalones y no hay rampas',
    'El hotel no se responsabiliza por objetos de valor no declarados',
    'Prohibido el consumo de bebidas alcohólicas',
    'Prohibido fumar en las habitaciones',
    'Prohibido hacer churrascos'
  ]::text[],
  recommendations = array[
    'Revisión mecánica de tu vehículo antes de viajar',
    'Protector solar y crema para la piel',
    'Repelente de insectos',
    'Traje de baño',
    'Zapatos cómodos o deportivos',
    'Toallas para usar fuera del hotel',
    'Bebidas hidratantes para los paseos'
  ]::text[],
  booking_conditions = booking_conditions || ' El hotel no tiene cunas ni equipamiento para bebés.',
  translations = (
    select coalesce(jsonb_object_agg(t.key,
      case when patch.value is null then t.value
      else t.value || jsonb_build_object(
        'restrictions', patch.value -> 'restrictions',
        'recommendations', patch.value -> 'recommendations',
        'booking_conditions', coalesce(t.value ->> 'booking_conditions', '') || (patch.value ->> 'baby'))
      end), '{}'::jsonb)
    from jsonb_each(p.translations) t
    left join jsonb_each('{
      "en": {
        "restrictions": ["Small pets are welcome; large pets require a deposit (ask us)", "Some rooms have two steps and there are no ramps", "The hotel is not responsible for undeclared valuables", "No alcoholic drinks allowed", "No smoking in the rooms", "No barbecues"],
        "recommendations": ["A mechanical check of your vehicle before the trip", "Sunscreen and skin cream", "Insect repellent", "Swimsuit", "Comfortable shoes or trainers", "Towels to use outside the hotel", "Hydrating drinks for the outings"],
        "baby": " The hotel has no cots or baby equipment."
      },
      "fr": {
        "restrictions": ["Petits animaux acceptés ; pour les grands animaux, une caution est demandée (renseigne-toi)", "Certaines chambres ont deux marches et il n''y a pas de rampe", "L''hôtel n''est pas responsable des objets de valeur non déclarés", "Consommation de boissons alcoolisées interdite", "Interdit de fumer dans les chambres", "Barbecues interdits"],
        "recommendations": ["Une révision mécanique de ton véhicule avant de partir", "Crème solaire et crème pour la peau", "Répulsif anti-moustiques", "Maillot de bain", "Chaussures confortables ou de sport", "Serviettes pour l''extérieur de l''hôtel", "Boissons hydratantes pour les excursions"],
        "baby": " L''hôtel ne dispose pas de lits bébé ni d''équipement pour bébés."
      },
      "pt": {
        "restrictions": ["Animais de pequeno porte são aceitos; para animais grandes é pedida uma garantia (consulte-nos)", "Alguns quartos têm dois degraus e não há rampas", "O hotel não se responsabiliza por objetos de valor não declarados", "Proibido o consumo de bebidas alcoólicas", "Proibido fumar nos quartos", "Proibido fazer churrasco"],
        "recommendations": ["Revisão mecânica do seu veículo antes da viagem", "Protetor solar e creme para a pele", "Repelente de insetos", "Roupa de banho", "Sapatos confortáveis ou tênis", "Toalhas para usar fora do hotel", "Bebidas hidratantes para os passeios"],
        "baby": " O hotel não tem berços nem equipamentos para bebês."
      },
      "de": {
        "restrictions": ["Kleine Haustiere sind erlaubt; für große Haustiere wird eine Kaution verlangt (frag uns)", "Einige Zimmer haben zwei Stufen, es gibt keine Rampen", "Das Hotel haftet nicht für nicht angemeldete Wertgegenstände", "Alkoholische Getränke sind nicht erlaubt", "Rauchen in den Zimmern verboten", "Grillen ist nicht erlaubt"],
        "recommendations": ["Eine technische Überprüfung deines Fahrzeugs vor der Reise", "Sonnenschutz und Hautcreme", "Insektenschutzmittel", "Badebekleidung", "Bequeme Schuhe oder Sportschuhe", "Handtücher für außerhalb des Hotels", "Erfrischende Getränke für die Ausflüge"],
        "baby": " Das Hotel hat keine Babybetten und keine Babyausstattung."
      },
      "zh": {
        "restrictions": ["可携带小型宠物；大型宠物需支付押金（请咨询我们）", "部分房间需上两级台阶，无无障碍坡道", "酒店不对未申报的贵重物品负责", "禁止饮酒", "客房内禁止吸烟", "禁止烧烤"],
        "recommendations": ["出发前检查车辆", "防晒霜和护肤霜", "驱蚊液", "泳衣", "舒适的鞋子或运动鞋", "在酒店外使用的毛巾", "外出游览时携带补水饮料"],
        "baby": "酒店不提供婴儿床或婴儿用品。"
      },
      "ja": {
        "restrictions": ["小型のペットは同伴可。大型のペットはデポジットが必要です（お問い合わせください）", "一部の客室は 2 段の段差があり、スロープはありません", "申告されていない貴重品について、ホテルは責任を負いません", "飲酒は禁止です", "客室内は禁煙です", "バーベキューは禁止です"],
        "recommendations": ["出発前の車両点検", "日焼け止めとスキンケアクリーム", "虫よけ", "水着", "歩きやすい靴やスニーカー", "ホテルの外で使うタオル", "観光用の水分補給ドリンク"],
        "baby": "ホテルにはベビーベッドや乳幼児用設備はありません。"
      },
      "ko": {
        "restrictions": ["소형 반려동물은 동반 가능하며, 대형 반려동물은 보증금이 필요해요(문의해 주세요)", "일부 객실은 계단 두 칸이 있고 경사로는 없어요", "신고하지 않은 귀중품에 대해 호텔은 책임지지 않아요", "음주는 금지예요", "객실 내 흡연은 금지예요", "바비큐는 금지예요"],
        "recommendations": ["출발 전 차량 정비 점검", "자외선 차단제와 피부 크림", "벌레 퇴치제", "수영복", "편한 신발이나 운동화", "호텔 밖에서 쓸 수건", "나들이용 수분 보충 음료"],
        "baby": " 호텔에는 아기 침대와 유아용품이 없어요."
      }
    }'::jsonb) patch on patch.key = t.key
  )
where p.slug = 'hotel-mami-vilma-robore' and p.reception_hours is null;
