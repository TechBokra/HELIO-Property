-- Content enrichment 2026-12-01, part 1: backups + home page + city content.
-- Inserted rows are registered as test data by triggers; rows that are UPDATED here are
-- backed up first so they can be restored (see README.md).

CREATE TABLE IF NOT EXISTS _migration_backup.properties_20261201 AS TABLE public.properties;
CREATE TABLE IF NOT EXISTS _migration_backup.projects_20261201 AS TABLE public.projects;
CREATE TABLE IF NOT EXISTS _migration_backup.partners_20261201 AS TABLE public.partners;
CREATE TABLE IF NOT EXISTS _migration_backup.portfolio_items_20261201 AS TABLE public.portfolio_items;
CREATE TABLE IF NOT EXISTS _migration_backup.site_content_20261201 AS TABLE public.site_content;
CREATE TABLE IF NOT EXISTS _migration_backup.cities_20261201 AS TABLE public.cities;

UPDATE public.site_content SET updated_at = now(), content = content
  || jsonb_build_object(
    'hero', (content->'hero') || jsonb_build_object(
      'ar', jsonb_build_object('title', 'اكتشف هليوبوليس الجديدة',
            'subtitle', 'عقارات موثّقة، تشطيب بأسعار واضحة، وديكورات جاهزة للتركيب — كل ما يحتاجه بيتك الجديد في مكان واحد.'),
      'en', jsonb_build_object('title', 'Discover New Heliopolis',
            'subtitle', 'Verified properties, clearly priced finishing and ready-to-install décor — everything your new home needs in one place.')),
    'services', jsonb_build_object('enabled', true,
      'ar', jsonb_build_object('title', 'خدماتنا', 'description', 'من أول ما تختار البيت لحد ما تستلمه جاهز للسكن.',
        'features', jsonb_build_array(
          jsonb_build_object('icon','BuildingIcon','link','/properties','title','بيع وشراء وإيجار',
            'description','عقارات من مطورين ومكاتب وملاك أفراد، بسعر وحالة متحقق منهما، وتواصل مباشر مع صاحب العرض.'),
          jsonb_build_object('icon','FinishingIcon','link','/finishing','title','تشطيب تسليم مفتاح',
            'description','استشارة، تصميم ثلاثي الأبعاد، ومقايسة واضحة، ثم تنفيذ على مراحل تتابعها بالصور من لوحة التحكم.'),
          jsonb_build_object('icon','DecorationIcon','link','/decorations','title','ديكور وتحف',
            'description','لوحات ومنحوتات وقطع ديكور من مصممين محليين، جاهزة أو بمقاسات حسب الطلب.'))),
      'en', jsonb_build_object('title', 'Our Services', 'description', 'From choosing your home to moving in.',
        'features', jsonb_build_array(
          jsonb_build_object('icon','BuildingIcon','link','/properties','title','Buy, Sell & Rent',
            'description','Listings from developers, agencies and owners, with verified price and status and direct contact.'),
          jsonb_build_object('icon','FinishingIcon','link','/finishing','title','Turnkey Finishing',
            'description','Consultation, 3D design and a clear bill of quantities, then staged execution you follow with photos.'),
          jsonb_build_object('icon','DecorationIcon','link','/decorations','title','Décor & Art',
            'description','Paintings, sculptures and décor pieces from local designers, ready-made or made to measure.')))),
    'whyUs', jsonb_build_object('enabled', true,
      'ar', jsonb_build_object('title', 'لماذا أونلي هيليو؟', 'description', 'منصة متخصصة في هليوبوليس الجديدة وما حولها، مش دليل عام.',
        'features', jsonb_build_array(
          jsonb_build_object('title','عقارات موثّقة','description','كل عرض بيتراجع سعره وحالته قبل النشر، وبيتأكد دورياً إنه لسه متاح.'),
          jsonb_build_object('title','أسعار واضحة','description','سعر المتر وطريقة الدفع والتقسيط ظاهرين على كل عقار ومقايسة.'),
          jsonb_build_object('title','متابعة كل طلب','description','كل طلب له رقم مرجعي، وتتابع حالته والرسايل الخاصة بيه من لوحة التحكم.'),
          jsonb_build_object('title','شركاء معتمدين','description','مطورين وشركات تشطيب ومصممين بيتراجع ملفهم وأعمالهم قبل ظهورهم.'))),
      'en', jsonb_build_object('title', 'Why Only Helio?', 'description', 'A platform focused on New Heliopolis and its surroundings, not a generic directory.',
        'features', jsonb_build_array(
          jsonb_build_object('title','Verified listings','description','Price and status are reviewed before publishing and re-confirmed periodically.'),
          jsonb_build_object('title','Clear prices','description','Price per m², payment method and installments are shown on every listing and quote.'),
          jsonb_build_object('title','Track every request','description','Each request has a reference number; follow its status and messages from your dashboard.'),
          jsonb_build_object('title','Approved partners','description','Developers, finishing companies and designers are reviewed before they appear.')))),
    'partners', (content->'partners') || jsonb_build_object(
      'ar', (content->'partners'->'ar') || jsonb_build_object('description', 'مطورين وشركات تشطيب ومكاتب عقارية ومصممين معتمدين في هليوبوليس الجديدة والشروق وبدر.'),
      'en', (content->'partners'->'en') || jsonb_build_object('description', 'Approved developers, finishing companies, agencies and designers across New Heliopolis, El Shorouk and Badr.')),
    'homeCTA', (content->'homeCTA') || jsonb_build_object(
      'ar', (content->'homeCTA'->'ar') || jsonb_build_object('title', 'جاهز تبدأ؟', 'subtitle', 'تصفّح العقارات المتاحة، أو اطلب مقايسة تشطيب لبيتك في دقائق.'),
      'en', (content->'homeCTA'->'en') || jsonb_build_object('title', 'Ready to start?', 'subtitle', 'Browse available properties, or request a finishing quote for your home in minutes.')),
    'footer', (content->'footer') || jsonb_build_object(
      'ar', (content->'footer'->'ar') || jsonb_build_object('description', 'أونلي هيليو: منصة عقارات وتشطيبات وديكور متخصصة في هليوبوليس الجديدة والمدن المحيطة بيها.'),
      'en', (content->'footer'->'en') || jsonb_build_object('description', 'Only Helio: a real estate, finishing and décor platform focused on New Heliopolis and the surrounding cities.')),
    'whyNewHeliopolis', (content->'whyNewHeliopolis') || jsonb_build_object(
      'ar', jsonb_set(content->'whyNewHeliopolis'->'ar', '{location,description}',
            to_jsonb('مدينة سكنية هادئة شرق القاهرة على طريق مصر–الإسماعيلية، بأحياء مخططة ومساحات خضراء، وقريبة من الشروق وبدر والعبور ومحاور الوصول للعاصمة الإدارية.'::text)),
      'en', jsonb_set(content->'whyNewHeliopolis'->'en', '{location,description}',
            to_jsonb('A calm residential city east of Cairo on the Cairo–Ismailia road, with planned districts and green spaces, close to El Shorouk, Badr, El Obour and the routes to the New Capital.'::text)))
  )
WHERE key = 'main_content';

UPDATE public.cities SET updated_at = now(),
  hero_image_url = CASE id
    WHEN 'heliopolis' THEN 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1795838687/hero-2.jpg'
    WHEN 'shorouk' THEN 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145310/onlyhelio_enrich/villa-exterior-2.jpg'
    WHEN 'badr' THEN 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145308/onlyhelio_enrich/villa-exterior-1.jpg' END,
  content_overrides = content_overrides || CASE id
    WHEN 'shorouk' THEN jsonb_build_object(
      'heroTitle', jsonb_build_object('ar','عقارات وخدمات مدينة الشروق','en','El Shorouk real estate & services'),
      'heroSubtitle', jsonb_build_object('ar','شقق وتاون هاوس وفيلات في كمبوندات الشروق، مع شركاء تشطيب وديكور يغطّون المدينة.','en','Apartments, townhouses and villas in El Shorouk compounds, with finishing and décor partners covering the city.'),
      'aboutTitle', jsonb_build_object('ar','لماذا الشروق؟','en','Why El Shorouk?'),
      'aboutDescription', jsonb_build_object('ar','مدينة مكتملة الخدمات من مدارس وجامعات ومراكز تجارية، ومناسبة للعائلات اللي عايزة مساحة أهدى قريبة من القاهرة الجديدة.','en','A fully serviced city with schools, universities and malls, suited to families who want a calmer space close to New Cairo.'))
    WHEN 'badr' THEN jsonb_build_object(
      'heroTitle', jsonb_build_object('ar','عقارات مدينة بدر','en','Badr City real estate'),
      'heroSubtitle', jsonb_build_object('ar','مشروعات سكنية وتجارية بأسعار مناسبة وخطط تقسيط، بجوار محاور العاصمة الإدارية.','en','Residential and commercial projects at accessible prices with installment plans, next to the New Capital routes.'),
      'aboutTitle', jsonb_build_object('ar','لماذا بدر؟','en','Why Badr?'),
      'aboutDescription', jsonb_build_object('ar','أسعار متر أقل من المدن المجاورة، ومساحات أوسع، وفرص نمو مع توسّع المنطقة الصناعية والعاصمة الإدارية.','en','Lower prices per m² than neighbouring cities, larger spaces, and growth potential as the industrial zone and the New Capital expand.'))
    ELSE jsonb_build_object(
      'aboutTitle', jsonb_build_object('ar','لماذا هليوبوليس الجديدة؟','en','Why New Heliopolis?'),
      'aboutDescription', jsonb_build_object('ar','أحياء مخططة ومساحات خضراء وكثافة سكانية منخفضة، مع خدمات بتكتمل حي بعد حي.','en','Planned districts, green spaces and low density, with services completing district by district.'))
  END;
