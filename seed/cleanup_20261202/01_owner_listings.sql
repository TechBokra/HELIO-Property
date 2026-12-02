-- 2026-12-02: owner-listing data aligned with the new flow
--   * removes 6 legacy "add your property" requests (old payload shape, test entries)
--   * brings the 2 pending demo requests to the new shape (title, address, listing period)
--   * adds 3 approved owner requests, each published under its city's Only Helio account,
--     covering live / ending soon / ended-and-archived
-- Backups: _migration_backup.requests_legacy_20261202. New rows are registered as test data.

create table if not exists _migration_backup.requests_legacy_20261202 as
select * from public.requests
where id in ('877593de-7ca0-46e1-9991-90a59a163a1c', '3ff4292d-954f-4ccc-a251-33f7c02a5869', '501a5528-57e4-4458-9f6e-1fce4f2cebdd',
             '18fa3646-f9b5-4c05-b020-ea74a7876e2c', 'e548e5ff-f3cb-4c6a-8f28-07d3fb743452', '4718899b-1a98-4a33-b787-f8949dbae368');

delete from public.test_data_registry where table_name = 'requests' and row_id::text in (select id::text from _migration_backup.requests_legacy_20261202);
delete from public.requests where id in (select id from _migration_backup.requests_legacy_20261202);

-- P1 (heliopolis, sale) and P2 (badr, rent): new-shape details + requested period
update public.requests set payload = jsonb_set(payload, '{propertyDetails}', (payload->'propertyDetails') || jsonb_build_object(
        'listingStartDate', to_char(current_date + 1, 'YYYY-MM-DD'),
        'listingEndDate', to_char(current_date + 61, 'YYYY-MM-DD'),
        'addressBilingual', jsonb_build_object('ar', 'الحي الخامس، هليوبوليس الجديدة', 'en', '5th District, New Heliopolis'),
        'description', jsonb_build_object('ar', 'شقة تشطيب كامل في الدور التالت، 3 غرف و2 حمام، مطبخ مجهز وتكييفات، قريبة من الخدمات والمدارس.', 'en', 'Fully finished 3rd-floor apartment, 3 bedrooms, 2 bathrooms, fitted kitchen and A/C, close to schools and services.'),
        'propertyType', jsonb_build_object('en', 'Apartment', 'ar', 'شقة'),
        'deliveryType', 'immediate', 'isInCompound', false, 'hasInstallments', false))
where id = md5('enr-P1')::uuid;

update public.requests set payload = jsonb_set(payload, '{propertyDetails}', (payload->'propertyDetails') || jsonb_build_object(
        'listingStartDate', to_char(current_date, 'YYYY-MM-DD'),
        'listingEndDate', to_char(current_date + 30, 'YYYY-MM-DD'),
        'addressBilingual', jsonb_build_object('ar', 'الحي المتميز، مدينة بدر', 'en', 'Distinguished District, Badr City'),
        'description', jsonb_build_object('ar', 'تاون هاوس نصف تشطيب للإيجار السنوي، 4 غرف و3 حمامات وحديقة خاصة، مناسب للعائلات أو كمقر إداري صغير.', 'en', 'Semi-finished townhouse for yearly rent, 4 bedrooms, 3 bathrooms and a private garden; suits families or a small office.'),
        'propertyType', jsonb_build_object('en', 'Townhouse', 'ar', 'تاون هاوس'),
        'deliveryType', 'immediate', 'isInCompound', true, 'hasInstallments', false))
where id = md5('enr-P2')::uuid;

-- Approved owner requests (O1 heliopolis live, O2 shorouk ending soon, O3 badr ended)
insert into public.requests (id, type, status, city_id, requester_name, requester_phone, requester_email, assigned_to, payload, created_at, updated_at)
select md5('own-' || k)::uuid, 'PROPERTY_LISTING_REQUEST', 'approved', city, name, phone, email, acct::uuid,
       jsonb_build_object(
           'cityId', city, 'contactTime', 'evening', 'cooperationType', coop,
           'paymentStatus', pay,
           'images', imgs,
           'createdPropertyId', md5('ownp-' || k)::uuid,
           'createdPropertyReference', 'OWN-' || upper(k),
           'operationalStatus', 'resolved',
           'propertyDetails', jsonb_build_object(
               'cityId', city,
               'purpose', jsonb_build_object('en', purpose_en, 'ar', purpose_ar),
               'title', jsonb_build_object('ar', title_ar, 'en', title_en),
               'description', jsonb_build_object('ar', desc_ar, 'en', desc_en),
               'propertyType', jsonb_build_object('en', type_en, 'ar', type_ar),
               'finishingStatus', jsonb_build_object('en', fin, 'ar', fin_ar),
               'area', area, 'price', price, 'bedrooms', beds, 'bathrooms', baths, 'floor', floor,
               'address', addr_ar, 'addressBilingual', jsonb_build_object('ar', addr_ar, 'en', addr_en),
               'deliveryType', 'immediate', 'isInCompound', false, 'hasInstallments', false,
               'listingStartDate', to_char(current_date + start_off, 'YYYY-MM-DD'),
               'listingEndDate', to_char(current_date + end_off, 'YYYY-MM-DD'),
               'contactMethod', 'platform')),
       now() - ((-start_off + 3) || ' days')::interval, now() - ((-start_off) || ' days')::interval
from (values
    ('o1', 'heliopolis', 'dd3e82c2-1810-4c29-a529-7394760b3c9d', 'منى الدسوقي', '01000000121', 'mona.desouky@example.com', 'commission', null,
     'For Sale', 'للبيع', 'شقة 165 م² تشطيب كامل بالحي الثالث', '165 m² fully finished apartment, 3rd District',
     'شقة 165 م² تشطيب كامل في الدور التاني، 3 غرف نوم منهم ماستر، 2 حمام، ريسبشن كبير بفيو مفتوح. قريبة من المحور والخدمات. المالك جاد في البيع.',
     '165 m² fully finished 2nd-floor apartment: 3 bedrooms incl. master, 2 bathrooms, large reception with open view, close to the main road and services.',
     'Apartment', 'شقة', 'Fully Finished', 'تشطيب كامل', 165, 4350000, 3, 2, 2,
     'الحي الثالث، هليوبوليس الجديدة', '3rd District, New Heliopolis', -10, 50,
     jsonb_build_array('https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145311/onlyhelio_enrich/living-room-1.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145312/onlyhelio_enrich/kitchen-1.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145316/onlyhelio_enrich/bedroom-2.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145318/onlyhelio_enrich/bathroom-1.jpg')),
    ('o2', 'shorouk', 'b3a2e5bc-04d6-4e28-af2c-4f6c7502ec17', 'خالد مرسي', '01000000122', 'khaled.morsy@example.com', 'paid_listing', 'paid',
     'For Rent', 'إيجار', 'شقة 130 م² مفروشة للإيجار بالحي الثامن', '130 m² furnished apartment for rent, 8th District',
     'شقة مفروشة بالكامل للإيجار الشهري، غرفتين وحمامين، مطبخ مجهز وتكييفات في كل الغرف، الدور التالت بأسانسير. متاحة فوراً.',
     'Fully furnished apartment for monthly rent: 2 bedrooms, 2 bathrooms, fitted kitchen and A/C in every room, 3rd floor with elevator. Available now.',
     'Apartment', 'شقة', 'Furnished', 'مفروش', 130, 16000, 2, 2, 3,
     'الحي الثامن، مدينة الشروق', '8th District, El Shorouk', -26, 4,
     jsonb_build_array('https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145313/onlyhelio_enrich/living-room-2.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145315/onlyhelio_enrich/living-room-3.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145316/onlyhelio_enrich/bedroom-2.jpg')),
    ('o3', 'badr', 'bd1939dc-90dd-4efc-9d00-afb9d0ed851f', 'هشام فاروق', '01000000123', 'hesham.farouk@example.com', 'commission', null,
     'For Sale', 'للبيع', 'تاون هاوس 220 م² نصف تشطيب بحديقة', '220 m² semi-finished townhouse with garden',
     'تاون هاوس نصف تشطيب على 3 أدوار، 4 غرف و3 حمامات، حديقة أمامية وخلفية وجراج خاص. مناسب لتشطيب بذوقك.',
     'Semi-finished three-level townhouse: 4 bedrooms, 3 bathrooms, front and back garden and private parking, ready for your own finishing.',
     'Townhouse', 'تاون هاوس', 'Semi Finished', 'نصف تشطيب', 220, 5900000, 4, 3, 0,
     'الحي المتميز، مدينة بدر', 'Distinguished District, Badr City', -45, -2,
     jsonb_build_array('https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145308/onlyhelio_enrich/villa-exterior-1.jpg', 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145311/onlyhelio_enrich/living-room-1.jpg'))
) as v(k, city, acct, name, phone, email, coop, pay, purpose_en, purpose_ar, title_ar, title_en, desc_ar, desc_en, type_en, type_ar, fin, fin_ar,
       area, price, beds, baths, floor, addr_ar, addr_en, start_off, end_off, imgs)
on conflict (id) do nothing;

insert into public.properties (id, partner_id, city_id, title_ar, title_en, description_ar, description_en, address_ar, address_en,
    main_image, gallery, status, type, price, area, beds, baths, floor, finishing_status, amenities, location,
    is_in_compound, installments_available, finance_available, delivery_immediate, contact_method,
    listing_status, publication_status, listing_start_date, listing_end_date, archived_at, archive_reason,
    source_type, source_request_id, verification_status, availability_status, cooperation_type, owner_name, contact_time,
    reference_number, created_by, created_at, updated_at, price_updated_at)
select md5('ownp-' || k)::uuid, r.assigned_to, r.city_id,
       pd->'title'->>'ar', pd->'title'->>'en', pd->'description'->>'ar', pd->'description'->>'en',
       pd->'addressBilingual'->>'ar', pd->'addressBilingual'->>'en',
       r.payload->'images'->>0, array(select jsonb_array_elements_text(r.payload->'images')),
       pd->'purpose'->>'en', pd->'propertyType'->>'en', (pd->>'price')::numeric, (pd->>'area')::numeric,
       (pd->>'bedrooms')::int, (pd->>'bathrooms')::int, (pd->>'floor')::int, pd->'finishingStatus'->>'en',
       amen, loc, false, false, false, true, 'platform',
       case when ended then 'inactive' else 'active' end,
       case when ended then 'archived' else 'published' end,
       ((pd->>'listingStartDate')::date)::timestamp at time zone 'Africa/Cairo',
       ((pd->>'listingEndDate')::date + time '23:59:59') at time zone 'Africa/Cairo',
       case when ended then ((pd->>'listingEndDate')::date + 1)::timestamp at time zone 'Africa/Cairo' end,
       case when ended then 'listing_period_ended' end,
       'owner_public', r.id, 'pending', 'available', r.payload->>'cooperationType', r.requester_name, 'evening',
       'OWN-' || upper(k), '0e49c228-f7ec-49a5-8589-53bc01a2109a', r.updated_at, now(), r.updated_at
from (values
    ('o1', '{"ar":["مصعد","أمن وحراسة","جراج"],"en":["Elevator","Security","Parking"]}'::jsonb, '{"lat":30.1245,"lng":31.6152}'::jsonb, false),
    ('o2', '{"ar":["مصعد","تكييفات","مطبخ مجهز","مفروش"],"en":["Elevator","Air Conditioning","Fitted Kitchen","Furnished"]}'::jsonb, '{"lat":30.1361,"lng":31.6058}'::jsonb, false),
    ('o3', '{"ar":["حديقة خاصة","جراج"],"en":["Private Garden","Parking"]}'::jsonb, '{"lat":30.1428,"lng":31.7189}'::jsonb, true)
) as v(k, amen, loc, ended)
join public.requests r on r.id = md5('own-' || k)::uuid
cross join lateral (select r.payload->'propertyDetails' as pd) x
on conflict (id) do nothing;
