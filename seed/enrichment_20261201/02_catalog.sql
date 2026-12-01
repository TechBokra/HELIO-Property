-- Content enrichment 2026-12-01, part 2: properties, projects, partners, decorations.
-- Originals of every updated row are in _migration_backup.*_20261201 (part 1).

-- 1) Real brand names -> fictional ones (projects, property texts, a request note).
UPDATE public.projects SET updated_at = now(), name_ar = 'جاردينيا سيتي', name_en = 'Gardenia City' WHERE id = 'a4b2c1d3-6e7f-8a9b-0c1d-2e3f4a5b6c7d';
UPDATE public.projects SET updated_at = now(), name_ar = 'سيرينا فيو', name_en = 'Serena View' WHERE id = 'd5e1b2f4-3d9a-4e8c-a1b2-c3d4e5f6a9b0';
UPDATE public.projects SET updated_at = now(), name_ar = 'كمبوند إيست جيت هليوبوليس', name_en = 'East Gate New Heliopolis' WHERE id = '9bb598dc-f5a9-4900-8471-a9a5e7e101d3';
UPDATE public.properties SET
  title_ar = replace(replace(replace(replace(title_ar, 'البوسكو سيتي', 'جاردينيا سيتي'), 'البوسكو', 'جاردينيا سيتي'), 'لا فيستا', 'سيرينا فيو'), 'سوديك', 'إيست جيت'),
  title_en = replace(replace(replace(replace(title_en, 'Il Bosco City', 'Gardenia City'), 'Bosco', 'Gardenia City'), 'La Vista', 'Serena View'), 'Sodic', 'East Gate'),
  description_ar = replace(replace(replace(replace(description_ar, 'البوسكو سيتي', 'جاردينيا سيتي'), 'البوسكو', 'جاردينيا سيتي'), 'لا فيستا', 'سيرينا فيو'), 'سوديك', 'إيست جيت'),
  description_en = replace(replace(replace(replace(description_en, 'Il Bosco City', 'Gardenia City'), 'Bosco', 'Gardenia City'), 'La Vista', 'Serena View'), 'Sodic', 'East Gate')
WHERE id IN ('f1e2d3c4-b5a6-7f8e-9d0c-1b2a3f4e5d6c', 'e004fe0f-bcea-4fc7-99bc-476807cdf9a3');
UPDATE public.requests SET payload = replace(payload::text, 'البوسكو سيتي', 'جاردينيا سيتي')::jsonb WHERE id = '40ee86b6-9e3f-43ff-8b28-06dcf7001792';

-- 2) Data fixes: consistent status/finishing values, junk demo listing, missing fields.
UPDATE public.properties SET status = 'For Sale' WHERE status = 'sale';
UPDATE public.properties SET finishing_status = 'Semi Finished' WHERE finishing_status = 'Semi-Finished';
UPDATE public.properties SET title_ar = 'فيلا مستقلة بحديقة في الحي السابع', title_en = 'Standalone villa with garden, 7th District',
  area = 380, beds = 5, baths = 4, floor = 0, price = 14500000, description_ar = '', description_en = ''
  WHERE id = '2a04c901-3ec6-4b88-8544-bd8888c0411c';
UPDATE public.properties SET title_ar = 'شقة 136 م² نصف تشطيب بالحي الثالث', title_en = '136 m² semi-finished apartment, 3rd District'
  WHERE id = 'c699a319-ae78-479e-aae5-983942ddc0bd';
UPDATE public.properties SET title_ar = 'شقة 180 م² في جاردينيا سيتي', title_en = '180 m² apartment in Gardenia City'
  WHERE id = 'f1e2d3c4-b5a6-7f8e-9d0c-1b2a3f4e5d6c';
UPDATE public.properties SET beds = 0 WHERE id = 'b86a1032-4b9f-47d9-b6f7-05687f39e315';
UPDATE public.properties SET floor = 8 WHERE id = 'aaaa3333-3333-3333-3333-333333333333';

-- 3) Main image for listings without one, then a 4-photo gallery for every listing,
--    picked deterministically from a pool that matches the property type.
WITH pools AS (
  SELECT ARRAY[
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145311/onlyhelio_enrich/living-room-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145313/onlyhelio_enrich/living-room-2.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145315/onlyhelio_enrich/living-room-3.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145314/onlyhelio_enrich/bedroom-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145316/onlyhelio_enrich/bedroom-2.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145312/onlyhelio_enrich/kitchen-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145317/onlyhelio_enrich/kitchen-2.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145318/onlyhelio_enrich/bathroom-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116957/onlyhelio_properties/cmpxxz67ofdljmty3max.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116958/onlyhelio_properties/rel7gyzgzzdkzarhpxwc.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116959/onlyhelio_properties/mzsekua5s6kldmmknupp.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116960/onlyhelio_properties/nys8esu0n9geu47vgyyf.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116961/onlyhelio_properties/aq1uiwxnqtegur2eogt8.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116963/onlyhelio_properties/oiphizsingq4fgoca2sg.jpg'
  ] AS homes,
  ARRAY[
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145308/onlyhelio_enrich/villa-exterior-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145310/onlyhelio_enrich/villa-exterior-2.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145319/onlyhelio_enrich/villa-pool-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116965/onlyhelio_properties/n0knvvayfqfjwrche8ps.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116966/onlyhelio_properties/ypslvr4xhservrhquagh.jpg'
  ] AS villas,
  ARRAY[
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145320/onlyhelio_enrich/office-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145331/onlyhelio_enrich/shop-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145333/onlyhelio_enrich/clinic-1.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116954/onlyhelio_projects/lte2vvs0rsjv8mwef6xa.jpg',
    'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116955/onlyhelio_projects/wvtpiubfugvgf1gpbzhq.jpg'
  ] AS business
), picked AS (
  SELECT p.id,
    CASE WHEN p.type IN ('Commercial','Office','Clinic') THEN b.business
         WHEN p.type IN ('Villa','Townhouse','Twin House','Land') THEN b.villas || b.homes
         ELSE b.homes END AS pool,
    abs(hashtext(p.id::text)) AS h
  FROM public.properties p, pools b
)
UPDATE public.properties p SET
  main_image = CASE WHEN coalesce(p.main_image, '') = '' THEN x.pool[1 + (x.h % array_length(x.pool, 1))] ELSE p.main_image END,
  gallery = ARRAY(
    SELECT x.pool[1 + ((x.h + k * 3) % array_length(x.pool, 1))]
    FROM generate_series(1, 4) k
  )
FROM picked x WHERE x.id = p.id;

-- 4) Amenities where missing (keys are translated by the site).
UPDATE public.properties SET amenities = jsonb_build_object('ar', a, 'en', a)
FROM (SELECT id, CASE
    WHEN type IN ('Villa','Townhouse','Twin House') THEN '["Private Garden","Private Garage","Complete Privacy","24/7 Security","Maid''s Room"]'::jsonb
    WHEN type IN ('Commercial','Office','Clinic') THEN '["Elevator","Frontage on a Main Street","Parking","Fully Serviced"]'::jsonb
    WHEN type = 'Land' THEN '["Strategic Location","Electricity Meter","Water Meter","Quiet Area"]'::jsonb
    ELSE '["Elevator","Balcony","Security","Natural Gas","Separate Meters"]'::jsonb END AS a
  FROM public.properties) s
WHERE s.id = properties.id AND coalesce(jsonb_array_length(properties.amenities->'ar'), 0) = 0;

-- 5) Full descriptions for listings with a missing or one-line description.
UPDATE public.properties p SET
  description_ar = concat_ws(' ',
    format('%s بمساحة %s م²%s%s.',
      CASE p.type WHEN 'Apartment' THEN 'شقة' WHEN 'Villa' THEN 'فيلا' WHEN 'Townhouse' THEN 'تاون هاوس' WHEN 'Twin House' THEN 'توين هاوس'
        WHEN 'Duplex' THEN 'دوبلكس' WHEN 'Penthouse' THEN 'بنتهاوس' WHEN 'Studio' THEN 'استوديو' WHEN 'Clinic' THEN 'عيادة'
        WHEN 'Office' THEN 'مكتب إداري' WHEN 'Commercial' THEN 'وحدة تجارية' WHEN 'Land' THEN 'قطعة أرض' ELSE 'وحدة' END,
      trim(to_char(p.area, 'FM999G999')),
      CASE WHEN coalesce(p.beds, 0) > 0 THEN format('، %s غرف نوم و%s حمام', p.beds, greatest(coalesce(p.baths, 1), 1)) ELSE '' END,
      CASE WHEN p.type IN ('Villa','Townhouse','Twin House','Land') OR p.floor IS NULL THEN ''
           WHEN p.floor = 0 THEN '، في الدور الأرضي' ELSE format('، في الدور %s', p.floor) END),
    CASE p.finishing_status
      WHEN 'Semi Finished' THEN 'التشطيب نص تشطيب (محارة وكهرباء وسباكة)، فتقدر تكمّله بذوقك ومع شريك تشطيب من المنصة.'
      WHEN 'Fully Finished' THEN 'كاملة التشطيب وجاهزة للسكن فوراً.'
      WHEN 'Super Lux' THEN 'تشطيب سوبر لوكس بأرضيات بورسلين وإضاءة مخفية ومطبخ مجهّز.'
      WHEN 'Ultra Super Lux' THEN 'تشطيب ألترا سوبر لوكس بخامات مستوردة وتكييف مركزي وتفاصيل فندقية.'
      WHEN 'Core & Shell' THEN 'على الطوب الأحمر (Core & Shell)، مناسبة لو عايز تصمم وتشطّب من الصفر.'
      ELSE NULL END,
    format('تقع %s%s.',
      CASE p.city_id WHEN 'shorouk' THEN 'في مدينة الشروق' WHEN 'badr' THEN 'في مدينة بدر' ELSE 'في هليوبوليس الجديدة' END,
      coalesce((SELECT format(' ضمن مشروع «%s» بخدماته من أمن ومساحات خضراء', pr.name_ar) FROM public.projects pr WHERE pr.id = p.project_id), '')),
    CASE WHEN p.status = 'For Rent' THEN format('الإيجار %s جنيه شهرياً، والعقد سنوي قابل للتجديد.', trim(to_char(p.price, 'FM999G999G999')))
         WHEN coalesce(p.installments_available, false) THEN format('السعر %s جنيه، ومتاح نظام تقسيط بالاتفاق مع المالك.', trim(to_char(p.price, 'FM999G999G999')))
         ELSE format('السعر %s جنيه%s.', trim(to_char(p.price, 'FM999G999G999')),
              CASE WHEN p.area > 0 THEN format('، أي حوالي %s جنيه للمتر', trim(to_char(round(p.price / p.area), 'FM999G999'))) ELSE '' END) END,
    'المعاينة متاحة بالتنسيق مع فريق أونلي هيليو.'),
  description_en = concat_ws(' ',
    format('%s of %s m²%s%s.',
      CASE p.type WHEN 'Apartment' THEN 'An apartment' WHEN 'Villa' THEN 'A villa' WHEN 'Townhouse' THEN 'A townhouse' WHEN 'Twin House' THEN 'A twin house'
        WHEN 'Duplex' THEN 'A duplex' WHEN 'Penthouse' THEN 'A penthouse' WHEN 'Studio' THEN 'A studio' WHEN 'Clinic' THEN 'A clinic'
        WHEN 'Office' THEN 'An office' WHEN 'Commercial' THEN 'A commercial unit' WHEN 'Land' THEN 'A plot of land' ELSE 'A unit' END,
      trim(to_char(p.area, 'FM999G999')),
      CASE WHEN coalesce(p.beds, 0) > 0 THEN format(' with %s bedrooms and %s bathrooms', p.beds, greatest(coalesce(p.baths, 1), 1)) ELSE '' END,
      CASE WHEN p.type IN ('Villa','Townhouse','Twin House','Land') OR p.floor IS NULL THEN ''
           WHEN p.floor = 0 THEN ', on the ground floor' ELSE format(', on floor %s', p.floor) END),
    CASE p.finishing_status
      WHEN 'Semi Finished' THEN 'Semi-finished (plaster, electrics and plumbing), ready for you to complete with a finishing partner.'
      WHEN 'Fully Finished' THEN 'Fully finished and ready to move in.'
      WHEN 'Super Lux' THEN 'Super-lux finishing with porcelain floors, hidden lighting and a fitted kitchen.'
      WHEN 'Ultra Super Lux' THEN 'Ultra-super-lux finishing with imported materials, central A/C and hotel-grade details.'
      WHEN 'Core & Shell' THEN 'Core & shell, ideal if you want to design and finish from scratch.'
      ELSE NULL END,
    format('Located %s%s.',
      CASE p.city_id WHEN 'shorouk' THEN 'in El Shorouk' WHEN 'badr' THEN 'in Badr City' ELSE 'in New Heliopolis' END,
      coalesce((SELECT format(' within "%s", with security and green spaces', pr.name_en) FROM public.projects pr WHERE pr.id = p.project_id), '')),
    CASE WHEN p.status = 'For Rent' THEN format('Rent: EGP %s per month, annual renewable contract.', trim(to_char(p.price, 'FM999G999G999')))
         WHEN coalesce(p.installments_available, false) THEN format('Price: EGP %s, with installments available by agreement with the owner.', trim(to_char(p.price, 'FM999G999G999')))
         ELSE format('Price: EGP %s%s.', trim(to_char(p.price, 'FM999G999G999')),
              CASE WHEN p.area > 0 THEN format(', about EGP %s per m²', trim(to_char(round(p.price / p.area), 'FM999G999'))) ELSE '' END) END,
    'Viewings can be arranged with the Only Helio team.')
WHERE length(coalesce(p.description_ar, '')) < 100;

-- 6) Projects: bilingual features with icons, and full descriptions.
WITH m(en, ar, icon) AS (VALUES
  ('Mosque','مسجد',NULL), ('Smart Security','أمن ذكي','ShieldCheckIcon'), ('Backup Power','مولدات احتياطية',NULL),
  ('Health & Wellness Spa','سبا ونادي صحي',NULL), ('Green Spaces','مساحات خضراء','ParkIcon'), ('Underground Valet','فاليه جراج تحت الأرض',NULL),
  ('Crystal Lagoons','بحيرات كريستالية','SwimmingPoolIcon'), ('Bicycle Lanes','مسارات دراجات','ParkIcon'), ('Smart Home Systems','أنظمة سمارت هوم',NULL),
  ('Spanish Courtyards','أفنية بطراز إسباني','ParkIcon'), ('Security','أمن وحراسة','ShieldCheckIcon'), ('Kids Aqua Park','أكوا بارك للأطفال','SwimmingPoolIcon'),
  ('Jogging Tracks','مسارات جري','ParkIcon'), ('Kids Play Area','منطقة ألعاب أطفال','ParkIcon'), ('Private Clubhouse','كلوب هاوس خاص',NULL),
  ('Commercial Mall','مول تجاري','ShoppingCartIcon'), ('Infinity Pool','حمام سباحة إنفينيتي','SwimmingPoolIcon'), ('Lakes','بحيرات صناعية','SwimmingPoolIcon'),
  ('Cycling Paths','مسارات دراجات','ParkIcon'), ('Landscaped Gardens','حدائق ولاندسكيب','ParkIcon'), ('Medical Units','وحدات طبية',NULL),
  ('Underground Parking','جراج تحت الأرض',NULL), ('Medical Compliance','مطابقة لاشتراطات العيادات',NULL), ('Commercial Area','منطقة تجارية','BuildingStorefrontIcon'),
  ('Commercial Strip','ممشى تجاري','BuildingStorefrontIcon'), ('Smart Security 24/7','أمن ذكي 24/7','ShieldCheckIcon'), ('Pool','حمام سباحة','SwimmingPoolIcon'),
  ('Clubhouse','كلوب هاوس',NULL), ('High-speed Elevators','مصاعد سريعة','ElevatorIcon'), ('Walking Trails','ممشى','ParkIcon'), ('Gym','جيم',NULL),
  ('Central Park','حديقة مركزية','ParkIcon'), ('Kids Area','منطقة أطفال','ParkIcon'), ('Sports Club','نادي رياضي',NULL),
  ('International School Zone','منطقة مدارس دولية',NULL), ('Solar Powered','طاقة شمسية',NULL), ('Parking','أماكن انتظار',NULL),
  ('Open Views','إطلالات مفتوحة','ParkIcon'), ('Security 24/7','أمن 24/7','ShieldCheckIcon'), ('Executive Meeting Rooms','قاعات اجتماعات',NULL)
), src AS (
  SELECT p.id, f.val, f.ord FROM public.projects p,
    LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.features) = 'array' THEN p.features
      WHEN jsonb_typeof(p.features) = 'string' THEN (p.features #>> '{}')::jsonb ELSE '[]'::jsonb END) WITH ORDINALITY f(val, ord)
), built AS (
  SELECT s.id, jsonb_agg(jsonb_strip_nulls(jsonb_build_object('icon', m.icon, 'text', jsonb_build_object('ar', coalesce(m.ar, s.val), 'en', s.val))) ORDER BY s.ord) f
  FROM src s LEFT JOIN m ON m.en = s.val GROUP BY s.id
)
UPDATE public.projects p SET features = b.f, updated_at = now() FROM built b WHERE b.id = p.id;

UPDATE public.projects SET updated_at = now(),
  features = '[{"icon":"ShieldCheckIcon","text":{"ar":"أمن وحراسة 24/7","en":"24/7 Security"}},{"icon":"ElevatorIcon","text":{"ar":"مصاعد حديثة","en":"Modern elevators"}},{"icon":"ParkIcon","text":{"ar":"لاندسكيب وروف جاردن","en":"Landscaping & roof garden"}},{"text":{"ar":"جراج تحت الأرض","en":"Underground parking"}}]'::jsonb
WHERE jsonb_typeof(features) <> 'array' OR jsonb_array_length(features) = 0;

UPDATE public.projects p SET updated_at = now(),
  description_ar = format('«%s» مشروع %s من تطوير %s في %s. %s يضم %s وحدة معروضة حالياً على المنصة، مع %s. الأسعار وخطط السداد بتتحدث أول بأول، وتقدر تطلب زيارة للموقع أو تتواصل مع المطور مباشرة.',
    p.name_ar,
    CASE WHEN p.name_en ~* 'business|square|complex' THEN 'إداري وتجاري' ELSE 'سكني متكامل' END,
    coalesce((SELECT name_ar FROM public.partners WHERE id = p.partner_id), 'أحد شركائنا'),
    CASE p.city_id WHEN 'shorouk' THEN 'مدينة الشروق' WHEN 'badr' THEN 'مدينة بدر' ELSE 'هليوبوليس الجديدة' END,
    CASE WHEN p.name_en ~* 'business|square|complex' THEN 'مكاتب وعيادات ومحلات بمساحات مختلفة،' ELSE 'شقق وتاون هاوس وفيلات بمساحات متنوعة،' END,
    (SELECT count(*) FROM public.properties x WHERE x.project_id = p.id),
    coalesce((SELECT string_agg(e->'text'->>'ar', '، ') FROM jsonb_array_elements(p.features) e), 'خدمات متكاملة')),
  description_en = format('"%s" is a %s project by %s in %s. %s %s listing(s) are currently on the platform, with %s. Prices and payment plans are kept up to date; request a site visit or contact the developer directly.',
    p.name_en,
    CASE WHEN p.name_en ~* 'business|square|complex' THEN 'business and commercial' ELSE 'fully serviced residential' END,
    coalesce((SELECT name_en FROM public.partners WHERE id = p.partner_id), 'one of our partners'),
    CASE p.city_id WHEN 'shorouk' THEN 'El Shorouk' WHEN 'badr' THEN 'Badr City' ELSE 'New Heliopolis' END,
    CASE WHEN p.name_en ~* 'business|square|complex' THEN 'Offices, clinics and shops of different sizes;' ELSE 'Apartments, townhouses and villas in different sizes;' END,
    (SELECT count(*) FROM public.properties x WHERE x.project_id = p.id),
    coalesce((SELECT string_agg(e->'text'->>'en', ', ') FROM jsonb_array_elements(p.features) e), 'full services'))
WHERE length(coalesce(p.description_ar, '')) < 100;

-- 7) Partners: replace placeholder demo profiles, fill short descriptions.
UPDATE public.partners SET updated_at = now(), name_ar = 'دار المعمار للتطوير العقاري', name_en = 'Dar El Meamar Developments',
  description_ar = 'شركة تطوير عقاري متوسطة الحجم تركّز على العمارات السكنية منخفضة الكثافة في هليوبوليس الجديدة، بتسليم نص تشطيب وخطط سداد حتى 6 سنوات.',
  description_en = 'A mid-size developer focused on low-density residential buildings in New Heliopolis, delivering semi-finished units with payment plans of up to 6 years.'
WHERE id = '9d0345ed-c388-482c-ae37-4401ac436148';
UPDATE public.partners SET updated_at = now(), name_ar = 'أتيليه ديكورا للفنون', name_en = 'Decora Art Atelier',
  role = 'finishing_partner', allowed_cities = ARRAY['heliopolis','shorouk','badr'],
  image_url = 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145330/onlyhelio_enrich/decor-living-1.jpg',
  description_ar = 'أتيليه فنون وديكور: لوحات كانفس مرسومة يدوياً، منحوتات جدارية، وتحف بتصميمات حصرية. التنفيذ بالمقاس المطلوب والتوصيل والتركيب داخل المدينة.',
  description_en = 'An art and décor atelier: hand-painted canvases, wall sculptures and exclusive décor pieces. Made to measure, with delivery and installation in the city.'
WHERE id = 'ccc41045-8190-42da-bbe3-6c4f4c3f789f';
UPDATE public.partners SET updated_at = now(), image_url = 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116953/onlyhelio_projects/jwdz5u2jrcoxeajjaf2i.jpg'
WHERE id = '11111111-2222-3333-4444-555555555554' AND coalesce(image_url, '') = '';
UPDATE public.partners SET updated_at = now(), description_ar = v.ar, description_en = v.en
FROM (VALUES
  ('163cd876-165a-452f-9f97-03806418ffec', 'مطوّر لكمبوندات متكاملة في هليوبوليس الجديدة والشروق وبدر: بحيرات ونوادي ومساحات خضراء واسعة، مع تسليمات على مراحل وخطط سداد طويلة.', 'Developer of fully serviced compounds in New Heliopolis, El Shorouk and Badr: lagoons, clubhouses and wide green spaces, with phased deliveries and long payment plans.'),
  ('2c16d130-90f0-4ecc-8a66-4921ba07b999', 'من أقدم المطورين في هليوبوليس الجديدة منذ 2010. محفظة من الكمبوندات السكنية والمجمعات الإدارية، وسجل تسليمات في مواعيدها.', 'One of the earliest developers in New Heliopolis since 2010, with residential compounds and business complexes and a record of on-time deliveries.'),
  ('d6c6df9f-2f90-452d-a921-729b924ec6ac', 'مكتب تسويق عقاري متخصص في إعادة البيع والإيجار في هليوبوليس الجديدة والشروق وبدر، بفريق معاينات وتسعير ميداني.', 'A brokerage specialised in resale and rentals across New Heliopolis, El Shorouk and Badr, with an on-site viewing and pricing team.'),
  ('1abedf24-36ef-4278-ab86-6bb73fe52512', 'تصميم داخلي وتشطيبات راقية للشقق والفيلات: تصميم ثلاثي الأبعاد، مقايسة تفصيلية، وتنفيذ بإشراف مهندس مقيم وضمان سنتين.', 'Interior design and high-end finishing for apartments and villas: 3D design, detailed BOQ and execution under a resident engineer, with a two-year warranty.'),
  ('c71db50e-5817-47ad-ad96-23fddc62e650', 'حساب المنصة لعرض عقارات الملاك الأفراد والعقارات اللي بتديرها أونلي هيليو بنفسها، بعد مراجعة السعر والأوراق.', 'The platform account for owner listings and properties managed by Only Helio itself, after price and paperwork review.')
) AS v(id, ar, en) WHERE partners.id = v.id::uuid;

-- 8) Decorations: owner fix + 9 new pieces (3 per category).
UPDATE public.portfolio_items SET partner_id = '4eda4577-34a4-46c4-8cfa-7ad30654fd3b', updated_at = now()
WHERE partner_id = '78ca2207-40b7-44d2-b624-dce93c427b35';
INSERT INTO public.portfolio_items (partner_id, title_ar, title_en, category_ar, category_en, category_id, image_url, price, dimensions, availability) VALUES
  ('4eda4577-34a4-46c4-8cfa-7ad30654fd3b','لوحة زيتية تجريدية بدرجات الأوكر والكريمي','Abstract oil painting in ochre and cream','لوحات كانفس','Canvas Paintings','b261f2b7-8af7-4378-a311-7d6c9d17126b','https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145324/onlyhelio_enrich/decor-canvas-1.jpg',6500,'90 × 120 سم','Made to Order'),
  ('c801a700-f6d2-466f-8497-dc97ac163ea3','لوحة ورود معاصرة بإطار خشب جوز','Contemporary floral canvas with walnut frame','لوحات كانفس','Canvas Paintings','b261f2b7-8af7-4378-a311-7d6c9d17126b','https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145328/onlyhelio_enrich/decor-canvas-3.jpg',4200,'70 × 100 سم','In Stock'),
  ('ccc41045-8190-42da-bbe3-6c4f4c3f789f','ثنائي لوحات تجريدية للصالون','Pair of abstract canvases for the living room','لوحات كانفس','Canvas Paintings','b261f2b7-8af7-4378-a311-7d6c9d17126b','https://res.cloudinary.com/dwg0hr34g/image/upload/v1791117033/onlyhelio_portfolio/laglyzpqowom2teknp7e.jpg',7800,'2 × (60 × 90) سم','Made to Order'),
  ('ccc41045-8190-42da-bbe3-6c4f4c3f789f','بانوه جداري خشبي بإضاءة LED','Wooden wall panel with LED lighting','منحوتات جدارية','Wall Sculptures','9fa96ab4-10d4-48a1-a113-d9de256506ee','https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145327/onlyhelio_enrich/decor-wall-1.jpg',11500,'180 × 90 سم','Made to Order'),
  ('4eda4577-34a4-46c4-8cfa-7ad30654fd3b','منحوتة جدارية دوائر متداخلة نحاسية','Interlocking copper circles wall sculpture','منحوتات جدارية','Wall Sculptures','9fa96ab4-10d4-48a1-a113-d9de256506ee','https://res.cloudinary.com/dwg0hr34g/image/upload/v1791117032/onlyhelio_portfolio/zzrfmjn7oqtoqqbt5qnp.jpg',9200,'100 × 60 سم','In Stock'),
  ('c801a700-f6d2-466f-8497-dc97ac163ea3','جدارية جبس ثلاثية الأبعاد بنقشة أمواج','3D plaster wall art with wave pattern','منحوتات جدارية','Wall Sculptures','9fa96ab4-10d4-48a1-a113-d9de256506ee','https://res.cloudinary.com/dwg0hr34g/image/upload/v1791116949/onlyhelio_portfolio/jdnzaetqi7i5n74erpmh.jpg',5600,'120 × 80 سم','Made to Order'),
  ('ccc41045-8190-42da-bbe3-6c4f4c3f789f','فازة سيراميك يدوية بلون الرمل','Handmade sand-tone ceramic vase','تحف وديكورات','Decor & Antiques','e554c51d-7871-482c-a6ae-578feffab861','https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145326/onlyhelio_enrich/decor-vase-1.jpg',1350,'ارتفاع 45 سم','In Stock'),
  ('4eda4577-34a4-46c4-8cfa-7ad30654fd3b','طقم ركن قراءة: فوتيه ولمبادير وسجادة','Reading corner set: armchair, floor lamp and rug','تحف وديكورات','Decor & Antiques','e554c51d-7871-482c-a6ae-578feffab861','https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145330/onlyhelio_enrich/decor-living-1.jpg',18500,'مساحة 2 × 2 م','Made to Order'),
  ('c801a700-f6d2-466f-8497-dc97ac163ea3','مرآة دائرية بإطار روطان','Round mirror with rattan frame','تحف وديكورات','Decor & Antiques','e554c51d-7871-482c-a6ae-578feffab861','https://res.cloudinary.com/dwg0hr34g/image/upload/v1791117030/onlyhelio_portfolio/u55h1xxqmvffkty6x8q2.jpg',2900,'قطر 80 سم','In Stock');
