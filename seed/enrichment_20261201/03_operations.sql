-- Content enrichment 2026-12-01, part 3: operational data for every dashboard.
-- All rows are registered as test data by triggers (test_mode on). Contact details are
-- placeholders (0100000xxxx, @example.com).
-- Ids are md5-derived so the script is easy to trace: md5('enr-<key>')::uuid.

-- A) 16 requests across all types and stages.
INSERT INTO public.requests (id, type, status, city_id, requester_name, requester_phone, requester_email, customer_id, assigned_to, payload, created_at, updated_at)
SELECT md5('enr-' || k)::uuid, t, s, c, n, ph, em, cust, asg, pl, now() - (ago || ' days')::interval, now() - (upd || ' days')::interval
FROM (VALUES
  ('L1','LEAD','new','heliopolis','كريم عادل','01000000101','karim.adel@example.com','11111111-2222-3333-4444-555555555553'::uuid,
     (SELECT partner_id FROM properties WHERE id='573f31b2-385e-58b4-81cf-aa8f500dfd8d'),
     jsonb_build_object('serviceType','property','propertyId','573f31b2-385e-58b4-81cf-aa8f500dfd8d','propertyTitle',(SELECT title_ar FROM properties WHERE id='573f31b2-385e-58b4-81cf-aa8f500dfd8d'),
       'serviceTitle','استفسار عن شقة 160 م² بالقرب من محور السويس','contactTime','evening','customerNotes','محتاج أعرف هل في إمكانية تقسيط على 3 سنين، وإمتى ممكن أعاين؟','source','property_page','cityId','heliopolis'), 2, 2),
  ('L2','LEAD','contacted','heliopolis','منى سمير','01000000102','mona.samir@example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='cd6f9d9c-e1cf-5c7a-a832-8c636cb1a12c'),
     jsonb_build_object('serviceType','property','propertyId','cd6f9d9c-e1cf-5c7a-a832-8c636cb1a12c','propertyTitle',(SELECT title_ar FROM properties WHERE id='cd6f9d9c-e1cf-5c7a-a832-8c636cb1a12c'),
       'serviceTitle','استفسار عن بنتهاوس بإطلالة بانورامية','contactTime','morning','customerNotes','الروف مساحته كام؟ وهل السعر قابل للتفاوض؟','source','search','cityId','heliopolis'), 6, 4),
  ('L3','LEAD','site-visit','shorouk','أحمد فؤاد','01000000103','ahmed.fouad@example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='2130af7f-2309-57d6-8548-33d35ce6f518'),
     jsonb_build_object('serviceType','property','propertyId','2130af7f-2309-57d6-8548-33d35ce6f518','propertyTitle',(SELECT title_ar FROM properties WHERE id='2130af7f-2309-57d6-8548-33d35ce6f518'),
       'serviceTitle','طلب معاينة شقة بإطلالة على الحديقة المركزية','contactTime','afternoon','customerNotes','متاح للمعاينة يوم الخميس بعد العصر.','source','property_page','cityId','shorouk'), 9, 3),
  ('L4','LEAD','site-visit','badr','هالة مصطفى','01000000104','hala.mostafa@example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='48c7315b-cda5-583a-9edc-077b4abf0687'),
     jsonb_build_object('serviceType','property','propertyId','48c7315b-cda5-583a-9edc-077b4abf0687','propertyTitle',(SELECT title_ar FROM properties WHERE id='48c7315b-cda5-583a-9edc-077b4abf0687'),
       'serviceTitle','استفسار عن تاون هاوس بإطلالة مفتوحة','contactTime','evening','customerNotes','عايزة أعرف ميعاد التسليم ونظام الصيانة.','source','city_page','cityId','badr'), 12, 5),
  ('L5','LEAD','completed','shorouk','عمرو حلمي','01000000105','amr.helmy@example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='312f880a-109a-55c8-827b-ecbb00cd24f0'),
     jsonb_build_object('serviceType','property','propertyId','312f880a-109a-55c8-827b-ecbb00cd24f0','propertyTitle',(SELECT title_ar FROM properties WHERE id='312f880a-109a-55c8-827b-ecbb00cd24f0'),
       'serviceTitle','إيجار شقة قريبة من الجامعات','contactTime','morning','customerNotes','للإيجار سنة لطالب جامعي مع الأسرة.','source','property_page','cityId','shorouk'), 25, 15),
  ('L6','LEAD','cancelled','badr','ياسمين رأفت','01000000106','yasmine.raafat@example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='5da5d47e-23ea-5e30-912a-104bfe4cba46'),
     jsonb_build_object('serviceType','property','propertyId','5da5d47e-23ea-5e30-912a-104bfe4cba46','propertyTitle',(SELECT title_ar FROM properties WHERE id='5da5d47e-23ea-5e30-912a-104bfe4cba46'),
       'serviceTitle','استفسار عن شقة 3 غرف في بدر','contactTime','evening','customerNotes','اشتريت وحدة تانية، شكراً.','source','search','cityId','badr'), 20, 14),
  ('L7','LEAD','contacted','shorouk','شركة ميديكال بلس','01000000107','info@medicalplus.example.com',NULL,
     (SELECT partner_id FROM properties WHERE id='21a98c32-0f62-5efe-8f97-17e62907df64'),
     jsonb_build_object('serviceType','property','propertyId','21a98c32-0f62-5efe-8f97-17e62907df64','propertyTitle',(SELECT title_ar FROM properties WHERE id='21a98c32-0f62-5efe-8f97-17e62907df64'),
       'serviceTitle','مكتب إداري بواجهة زجاجية','contactTime','morning','customerNotes','محتاجين مكتبين متجاورين لو متاح.','source','project_page','cityId','shorouk'), 4, 3),
  ('F1','LEAD','new','shorouk','نادين خالد','01000000108','nadine.khaled@example.com',NULL,NULL,
     jsonb_build_object('serviceType','finishing','requestChannel','direct_provider','providerServiceId',(SELECT id FROM partner_finishing_services WHERE category_id='turnkey' AND approval_status='approved' AND is_listed ORDER BY display_order, created_at LIMIT 1),
       'serviceTitle','تشطيب كامل لشقة 145 م²','propertyArea',145,'estimatedCost',620000,'contactTime','evening','customerNotes','الشقة نص تشطيب، عايزة ستايل مودرن بألوان هادية.','cityId','shorouk'), 1, 1),
  ('F2','LEAD','quoted','heliopolis','محمد الشناوي','01000000109','m.elshenawy@example.com',NULL,NULL,
     jsonb_build_object('serviceType','finishing','requestChannel','direct_provider','providerServiceId',(SELECT id FROM partner_finishing_services WHERE category_id='turnkey' AND approval_status='approved' AND is_listed ORDER BY display_order, created_at OFFSET 1 LIMIT 1),
       'serviceTitle','تشطيب تسليم مفتاح لفيلا 320 م²','propertyArea',320,'estimatedCost',1450000,'contactTime','morning','customerNotes','عايز 3 عروض أسعار للمقارنة قبل ما أبدأ.','cityId','heliopolis'), 10, 2),
  ('F3','LEAD','in-progress','heliopolis','أحمد العميل','01000000110','client1@example.com','11111111-2222-3333-4444-555555555553'::uuid,NULL,
     jsonb_build_object('serviceType','finishing','requestChannel','direct_provider','providerServiceId',(SELECT id FROM partner_finishing_services WHERE category_id='design_3d' AND approval_status='approved' AND is_listed ORDER BY display_order, created_at LIMIT 1),
       'serviceTitle','تصميم وتنفيذ شقة 175 م²','propertyArea',175,'estimatedCost',780000,'contactTime','afternoon','customerNotes','تصميم ثلاثي الأبعاد ثم تنفيذ كامل.','cityId','heliopolis'), 35, 1),
  ('F4','LEAD','completed','shorouk','ريم عبد الله','01000000111','reem.abdallah@example.com',NULL,NULL,
     jsonb_build_object('serviceType','finishing','requestChannel','direct_provider','providerServiceId',(SELECT id FROM partner_finishing_services WHERE category_id='consultation' AND approval_status='approved' AND is_listed ORDER BY display_order, created_at LIMIT 1),
       'serviceTitle','استشارة وتصور مبدئي لشقة 118 م²','propertyArea',118,'estimatedCost',3500,'contactTime','evening','customerNotes','محتاجة رأي مهندس قبل الشراء.','cityId','shorouk'), 30, 22),
  ('D1','LEAD','new','heliopolis','سلمى حسن','01000000112','salma.hassan@example.com',NULL,'f476c295-e80a-41ca-a63b-61ff2f579f71'::uuid,
     jsonb_build_object('serviceType','decoration','workItemId',(SELECT id FROM portfolio_items WHERE title_en='Abstract oil painting in ochre and cream' LIMIT 1),'workItemTitle','لوحة زيتية تجريدية بدرجات الأوكر والكريمي',
       'workItemPrice',6500,'dimensions','120 × 160 سم','serviceTitle','طلب لوحة بمقاس مخصص','contactTime','evening','customerNotes','نفس اللوحة بمقاس أكبر للصالة.','cityId','heliopolis'), 3, 3),
  ('D2','LEAD','contacted','heliopolis','طارق منصور','01000000113','tarek.mansour@example.com',NULL,'f476c295-e80a-41ca-a63b-61ff2f579f71'::uuid,
     jsonb_build_object('serviceType','decoration','workItemId',(SELECT id FROM portfolio_items WHERE title_en='Wooden wall panel with LED lighting' LIMIT 1),'workItemTitle','بانوه جداري خشبي بإضاءة LED',
       'workItemPrice',11500,'dimensions','240 × 100 سم','serviceTitle','بانوه خشبي لجدار التلفزيون','contactTime','morning','customerNotes','محتاج معاينة للمقاسات.','cityId','heliopolis'), 7, 5),
  ('P1','PROPERTY_LISTING_REQUEST','new','heliopolis','إبراهيم السيد','01000000114','ibrahim.elsayed@example.com',NULL,NULL,
     jsonb_build_object('contactTime','evening','cooperationType','commission','images',jsonb_build_array('https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145311/onlyhelio_enrich/living-room-1.jpg'),
       'propertyDetails',jsonb_build_object('area',150,'floor',3,'price',3200000,'bedrooms',3,'bathrooms',2,'type','Apartment','finishingStatus','Fully Finished',
         'title',jsonb_build_object('ar','شقة 150 م² كاملة التشطيب بالحي الخامس','en','150 m² fully finished apartment, 5th District'),
         'purpose',jsonb_build_object('ar','للبيع','en','For Sale'),'address','الحي الخامس، هليوبوليس الجديدة'),'cityId','heliopolis'), 2, 2),
  ('P2','PROPERTY_LISTING_REQUEST','new','badr','سامية عبد الحميد','01000000115','samia.ah@example.com',NULL,NULL,
     jsonb_build_object('contactTime','morning','cooperationType','fixed','images',jsonb_build_array('https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145308/onlyhelio_enrich/villa-exterior-1.jpg'),
       'propertyDetails',jsonb_build_object('area',240,'floor',0,'price',12000,'bedrooms',4,'bathrooms',3,'type','Townhouse','finishingStatus','Semi Finished',
         'title',jsonb_build_object('ar','تاون هاوس 240 م² للإيجار','en','240 m² townhouse for rent'),
         'purpose',jsonb_build_object('ar','إيجار','en','For Rent'),'address','الحي المتميز، مدينة بدر'),'cityId','badr'), 5, 5),
  ('A1','PARTNER_APPLICATION','new','heliopolis','م. شريف عزمي','01000000116','sherif.azmy@example.com',NULL,NULL,
     jsonb_build_object('companyName','عزمي للتصميم الداخلي','companyType','finishing','subscriptionPlan','professional','website','https://azmy-design.example.com',
       'description','مكتب تصميم داخلي وتنفيذ بخبرة 12 سنة في الفيلات والشقق الفاخرة.','companyAddress','التجمع الخامس، القاهرة الجديدة','cityId','heliopolis'), 1, 1),
  ('C1','CONTACT_MESSAGE','new','heliopolis','ليلى عمر','01000000117','laila.omar@example.com',NULL,NULL,
     jsonb_build_object('message','هل تقدموا خدمة إدارة وتأجير العقار نيابة عن المالك المقيم بالخارج؟','inquiryType','services','cityId','heliopolis'), 1, 1)
) AS v(k, t, s, c, n, ph, em, cust, asg, pl, ago, upd);

-- Align the automatic "created" history entries with the backdated requests.
UPDATE public.request_history h SET created_at = r.created_at
FROM public.requests r WHERE r.id = h.request_id AND h.action = 'created'
  AND r.id IN (SELECT md5('enr-' || k)::uuid FROM unnest(ARRAY['L1','L2','L3','L4','L5','L6','L7','F1','F2','F3','F4','D1','D2','P1','P2','A1','C1']) k);

-- B) Status history for requests that moved forward.
INSERT INTO public.request_history (request_id, actor_id, actor_name, actor_role, action, old_status, new_status, note, created_at)
SELECT md5('enr-' || k)::uuid, a.id, coalesce(a.name_ar, 'System'), coalesce(a.role, 'system'), 'status_changed', o, n, note, now() - (ago || ' days')::interval
FROM (VALUES
  ('L2', '2c16d130-90f0-4ecc-8a66-4921ba07b999', 'new', 'contacted', 'تم التواصل مع العميلة وإرسال مخطط الروف.', 4),
  ('L3', '2c16d130-90f0-4ecc-8a66-4921ba07b999', 'new', 'contacted', 'مكالمة أولى وتحديد موعد معاينة.', 7),
  ('L3', '2c16d130-90f0-4ecc-8a66-4921ba07b999', 'contacted', 'site-visit', 'المعاينة يوم الخميس الساعة 4 عصراً.', 3),
  ('L4', '163cd876-165a-452f-9f97-03806418ffec', 'new', 'site-visit', 'تم تحديد معاينة في الموقع مع مندوب المبيعات.', 5),
  ('L5', 'd6c6df9f-2f90-452d-a921-729b924ec6ac', 'new', 'contacted', 'إرسال صور إضافية للشقة.', 22),
  ('L5', 'd6c6df9f-2f90-452d-a921-729b924ec6ac', 'contacted', 'site-visit', 'معاينة مع الأسرة.', 19),
  ('L5', 'd6c6df9f-2f90-452d-a921-729b924ec6ac', 'site-visit', 'completed', 'تم توقيع عقد الإيجار لمدة سنة.', 15),
  ('L6', '163cd876-165a-452f-9f97-03806418ffec', 'new', 'cancelled', 'العميلة اشترت وحدة أخرى.', 14),
  ('L7', '163cd876-165a-452f-9f97-03806418ffec', 'new', 'contacted', 'إرسال عرض لمكتبين متجاورين.', 3),
  ('F2', '3e554896-eee8-4545-9c7f-0a79a4c1a9f1', 'new', 'quoted', 'وصلت 3 عروض أسعار من شركاء التشطيب.', 2),
  ('F3', '3e554896-eee8-4545-9c7f-0a79a4c1a9f1', 'new', 'quoted', 'تقديم المقايسة والتصميم المبدئي.', 28),
  ('F3', '3e554896-eee8-4545-9c7f-0a79a4c1a9f1', 'quoted', 'in-progress', 'اعتماد المقايسة وبدء التنفيذ.', 21),
  ('F4', '3e554896-eee8-4545-9c7f-0a79a4c1a9f1', 'new', 'completed', 'تمت الاستشارة وتسليم التصور المبدئي.', 22),
  ('D2', 'f476c295-e80a-41ca-a63b-61ff2f579f71', 'new', 'contacted', 'تحديد موعد معاينة لأخذ المقاسات.', 5)
) AS v(k, actor, o, n, note, ago)
LEFT JOIN public.partners a ON a.id = v.actor::uuid;

-- C) Conversation on the requests.
INSERT INTO public.request_messages (request_id, sender, sender_id, type, content, created_at)
SELECT md5('enr-' || k)::uuid, snd, sid::uuid, typ, msg, now() - (ago || ' hours')::interval
FROM (VALUES
  ('L1','client','11111111-2222-3333-4444-555555555553','message','مساء الخير، هل الشقة لسه متاحة؟ وإيه نظام التقسيط؟', 46),
  ('L2','partner','2c16d130-90f0-4ecc-8a66-4921ba07b999','message','أهلاً أستاذة منى، الروف 85 م² والسعر قابل لتفاوض بسيط عند الدفع كاش.', 96),
  ('L2','client',NULL,'message','تمام، ممكن مخطط الروف؟', 94),
  ('L3','partner','2c16d130-90f0-4ecc-8a66-4921ba07b999','message','تم تأكيد المعاينة يوم الخميس الساعة 4، العنوان هيتبعت لحضرتك قبلها بساعة.', 70),
  ('L3','admin','45b6ecf3-7e58-4a1a-993f-9b1e75cfd5bf','note','العميل جاد، ميزانيته في حدود السعر المعروض.', 68),
  ('L4','partner','163cd876-165a-452f-9f97-03806418ffec','message','التسليم خلال 6 شهور، والصيانة 2% من قيمة الوحدة.', 110),
  ('L5','partner','d6c6df9f-2f90-452d-a921-729b924ec6ac','message','تم إعداد العقد، في انتظار حضوركم للتوقيع.', 380),
  ('L5','client',NULL,'message','تمام، هنعدّي بكرة الصبح.', 375),
  ('L7','partner','163cd876-165a-452f-9f97-03806418ffec','message','متاح مكتبين متجاورين في نفس الدور بإجمالي 136 م².', 70),
  ('F2','admin','3e554896-eee8-4545-9c7f-0a79a4c1a9f1','note','تم إرسال الطلب لـ 3 شركاء تشطيب لتقديم عروض.', 220),
  ('F3','partner',NULL,'message','تم الانتهاء من أعمال التأسيس، وبنبدأ في المحارة الأسبوع ده.', 30),
  ('F3','client','11111111-2222-3333-4444-555555555553','message','ممتاز، ممكن صور للحمامات بعد العزل؟', 26),
  ('F4','partner',NULL,'message','تم إرسال التصور المبدئي وتوصيات قبل الشراء.', 530),
  ('D1','client',NULL,'message','هل ممكن نفس الألوان بس بمقاس 120 × 160؟', 70),
  ('D2','admin','f476c295-e80a-41ca-a63b-61ff2f579f71','message','موعد المعاينة السبت الساعة 12 ظهراً.', 115)
) AS v(k, snd, sid, typ, msg, ago);

-- D) Price quotes: 3 competing quotes on F2; accepted quotes on F3 and F4.
INSERT INTO public.finishing_quotes (request_id, partner_id, partner_name, total_price, price_per_sqm, currency, execution_timeline_days, warranty_months, scope_items, terms_and_conditions, status, notes, created_at)
SELECT md5('enr-' || k)::uuid, p.id, coalesce(p.name_ar, p.name_en), total, round(total / area), 'EGP', days, warranty,
  jsonb_build_array(
    jsonb_build_object('id','s1','category','mep','description',jsonb_build_object('ar','تأسيس كهرباء وسباكة','en','Electrical & plumbing rough-in'),'amount',round(total * 0.22)),
    jsonb_build_object('id','s2','category','masonry','description',jsonb_build_object('ar','محارة وعزل حمامات','en','Plastering & bathroom waterproofing'),'amount',round(total * 0.18)),
    jsonb_build_object('id','s3','category','flooring','description',jsonb_build_object('ar','أرضيات بورسلين وتركيب','en','Porcelain flooring & installation'),'amount',round(total * 0.25)),
    jsonb_build_object('id','s4','category','paint','description',jsonb_build_object('ar','دهانات وجبس بورد وإضاءة','en','Paint, gypsum board & lighting'),'amount',round(total * 0.2)),
    jsonb_build_object('id','s5','category','supervision','description',jsonb_build_object('ar','إشراف هندسي وإدارة موقع','en','Engineering supervision & site management'),'amount',total - round(total * 0.22) - round(total * 0.18) - round(total * 0.25) - round(total * 0.2))),
  'الدفع على 4 دفعات مرتبطة بمراحل التنفيذ. الأسعار شاملة الخامات المذكورة في المقايسة.', st, note, now() - (ago || ' days')::interval
FROM (VALUES
  ('F2','9e02aae5-4536-4a4d-8abd-d93a1a0ed874', 1520000, 320, 120, 24, 'submitted', 'شامل تكييفات مركزية.', 3),
  ('F2','1abedf24-36ef-4278-ab86-6bb73fe52512', 1390000, 320, 110, 24, 'submitted', 'بدون أعمال اللاندسكيب.', 3),
  ('F2','c596ab99-066d-41ba-a1f7-060e017ae638', 1260000, 320, 135, 12, 'submitted', 'خامات محلية بجودة عالية.', 2),
  ('F3','1abedf24-36ef-4278-ab86-6bb73fe52512', 760000, 175, 90, 24, 'accepted', 'تم الاعتماد بعد تعديل المطبخ.', 26),
  ('F4','f56963ec-41b7-41e7-b93d-4478c1df8045', 3500, 118, 3, 0, 'accepted', 'استشارة ومعاينة وتقرير.', 29)
) AS v(k, pid, total, area, days, warranty, st, note, ago)
JOIN public.partners p ON p.id = v.pid::uuid;

-- E) Execution stages: F3 in progress (stage 3 of 5), F4 done.
INSERT INTO public.finishing_milestones (request_id, stage_number, title_ar, title_en, description_ar, description_en, target_days, status, progress_percentage, payment_percentage, payment_status, completed_at, created_at)
SELECT md5('enr-' || k)::uuid, n, ta, te, da, de, days, st, prog, pay, pst,
  CASE WHEN st = 'completed' THEN now() - (done || ' days')::interval END, now() - '21 days'::interval
FROM (VALUES
  ('F3',1,'التصميم واعتماد الخامات','Design & material approval','تصميم ثلاثي الأبعاد واختيار الخامات والألوان مع العميل.','3D design and selecting materials and colours with the client.',10,'completed',100,10,'paid',18),
  ('F3',2,'التأسيس (كهرباء وسباكة وعزل)','Rough-in (electrical, plumbing, waterproofing)','تكسير وتعديلات معمارية وتأسيس الكهرباء والسباكة وعزل الحمامات.','Demolition, layout changes, electrical and plumbing rough-in, bathroom waterproofing.',20,'completed',100,25,'paid',6),
  ('F3',3,'المحارة والأرضيات','Plastering & flooring','محارة الحوائط وتركيب الأرضيات البورسلين.','Wall plastering and porcelain floor installation.',20,'in_progress',45,25,'due',NULL),
  ('F3',4,'الدهانات والجبس والإضاءة','Paint, gypsum & lighting','جبس بورد وإضاءة مخفية ودهانات نهائية.','Gypsum board, hidden lighting and final paint.',15,'pending',0,25,'pending',NULL),
  ('F3',5,'التشطيبات النهائية والتسليم','Final touches & handover','تركيب الأبواب والمطبخ والأجهزة الصحية والتنظيف والتسليم.','Doors, kitchen and sanitary ware installation, cleaning and handover.',10,'pending',0,15,'pending',NULL),
  ('F4',1,'المعاينة','Site visit','معاينة الشقة وقياس المساحات.','Site visit and measurements.',2,'completed',100,50,'paid',27),
  ('F4',2,'التصور المبدئي والتقرير','Concept & report','تصور مبدئي للتوزيع وتقرير بالملاحظات قبل الشراء.','Initial layout concept and a pre-purchase report.',3,'completed',100,50,'paid',23)
) AS v(k, n, ta, te, da, de, days, st, prog, pay, pst, done);

-- F) Invitations sent to finishing partners for F2.
INSERT INTO public.finishing_request_invitations (request_id, partner_id, invited_by, status, created_at)
SELECT md5('enr-F2')::uuid, pid::uuid, '3e554896-eee8-4545-9c7f-0a79a4c1a9f1'::uuid, 'invited', now() - '9 days'::interval
FROM unnest(ARRAY['9e02aae5-4536-4a4d-8abd-d93a1a0ed874','1abedf24-36ef-4278-ab86-6bb73fe52512','c596ab99-066d-41ba-a1f7-060e017ae638']) pid;

-- G) Site photos on F3's stages.
INSERT INTO public.execution_attachments (request_id, milestone_id, uploader_id, file_url, file_name, file_type, category, is_internal, created_at)
SELECT md5('enr-F3')::uuid, (SELECT id FROM public.finishing_milestones WHERE request_id = md5('enr-F3')::uuid AND stage_number = st),
  '1abedf24-36ef-4278-ab86-6bb73fe52512'::uuid, url, fname, 'photo', 'milestone_evidence', false, now() - (ago || ' days')::interval
FROM (VALUES
  (1, 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145315/onlyhelio_enrich/living-room-3.jpg', 'تصميم-الصالة-3D.jpg', 19),
  (2, 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145318/onlyhelio_enrich/bathroom-1.jpg', 'عزل-الحمام-الرئيسي.jpg', 8),
  (3, 'https://res.cloudinary.com/dwg0hr34g/image/upload/v1796145312/onlyhelio_enrich/kitchen-1.jpg', 'أرضيات-المطبخ.jpg', 2)
) AS v(st, url, fname, ago);

-- H) Notifications for the platform owner and two partners.
INSERT INTO public.notifications (user_id, message, link, is_read, created_at)
SELECT uid::uuid, jsonb_build_object('ar', ar, 'en', en), link, rd, now() - (ago || ' hours')::interval
FROM (VALUES
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','طلب انضمام شريك جديد: عزمي للتصميم الداخلي','New partner application: Azmy Interior Design','/admin/operations',false,20),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','طلب عرض عقار جديد من مالك: شقة 150 م² بالحي الخامس','New owner listing request: 150 m² apartment, 5th District','/admin/operations',false,40),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','3 عروض أسعار وصلت على طلب تشطيب فيلا 320 م²','3 quotes received for a 320 m² villa finishing request','/admin/operations',false,50),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','عقد إيجار جديد مكتمل في الشروق','A rental in El Shorouk was completed','/admin/operations',true,360),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','30 عقار في انتظار التدقيق والاعتماد','30 properties are awaiting verification','/admin/properties',true,72),
  ('11111111-2222-3333-4444-555555555553','بدأت المرحلة الثالثة في مشروع تشطيب شقتك: المحارة والأرضيات','Stage 3 of your finishing project has started: plastering & flooring','/my-dashboard/requests',false,48),
  ('1abedf24-36ef-4278-ab86-6bb73fe52512','تم قبول عرضك على طلب تصميم وتنفيذ شقة 175 م²','Your quote for the 175 m² apartment design & build was accepted','/dashboard/leads',true,620)
) AS v(uid, ar, en, link, rd, ago);

-- I) Favourites.
INSERT INTO public.customer_favorites (user_id, item_id, item_type, created_at)
SELECT uid::uuid, iid, typ, now() - (ago || ' days')::interval
FROM (VALUES
  ('11111111-2222-3333-4444-555555555553','573f31b2-385e-58b4-81cf-aa8f500dfd8d','property',3),
  ('11111111-2222-3333-4444-555555555553','cd6f9d9c-e1cf-5c7a-a832-8c636cb1a12c','property',5),
  ('11111111-2222-3333-4444-555555555553','2130af7f-2309-57d6-8548-33d35ce6f518','property',8),
  ('11111111-2222-3333-4444-555555555553','30fdb734-7634-5d0a-b604-4ee9e623a3fb','project',8),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','b5edfffc-06be-427f-b550-0e1e1fc3e749','property',2),
  ('0e49c228-f7ec-49a5-8589-53bc01a2109a','5fbee215-329b-463e-95c2-07e17435526a','project',2)
) AS v(uid, iid, typ, ago);

-- J) Price history on a few listings.
INSERT INTO public.property_history (property_id, changed_by, change_type, field_name, old_value, new_value, note, created_at)
SELECT pid::uuid, who, 'price_change', 'price', to_jsonb(oldp), to_jsonb(newp), note, now() - (ago || ' days')::interval
FROM (VALUES
  ('573f31b2-385e-58b4-81cf-aa8f500dfd8d','مجموعة مطوري هليوبوليس',4150000,3950000,'تخفيض للبيع السريع.',12),
  ('cd6f9d9c-e1cf-5c7a-a832-8c636cb1a12c','مجموعة مطوري هليوبوليس',7000000,7300000,'تحديث السعر بعد إضافة الروف.',20),
  ('2130af7f-2309-57d6-8548-33d35ce6f518','مجموعة مطوري هليوبوليس',3500000,3650000,'تحديث قائمة أسعار المرحلة الثانية.',30),
  ('928dbb2b-a305-5aed-acb4-ad962e09386e','المستقبل للتسويق العقاري',22500000,21000000,'المالك وافق على تخفيض.',9),
  ('312f880a-109a-55c8-827b-ecbb00cd24f0','المستقبل للتسويق العقاري',16000,18000,'تحديث سعر الإيجار السنوي.',40)
) AS v(pid, who, oldp, newp, note, ago);

-- K) Transactions.
INSERT INTO public.transactions (user_id, user_name, amount, currency, type, description, method, status, reference_number, city_id, created_at)
SELECT uid::uuid, uname, amt, 'EGP', typ, descr, meth, st, ref, city, now() - (ago || ' days')::interval
FROM (VALUES
  ('163cd876-165a-452f-9f97-03806418ffec','جراند هايتس للتطوير',15000,'subscription_fee','اشتراك باقة المطورين - 3 شهور','instapay','paid','TX-2026-1101','heliopolis',28),
  ('1abedf24-36ef-4278-ab86-6bb73fe52512','شركة تشطيبات النخبة',7600,'commission','عمولة 1% على مشروع تشطيب شقة 175 م²','wallet','paid','TX-2026-1102','heliopolis',20),
  ('d6c6df9f-2f90-452d-a921-729b924ec6ac','المستقبل للتسويق العقاري',9000,'commission','عمولة إيجار شقة في الشروق','instapay','reviewing','TX-2026-1103','shorouk',14),
  (NULL,'إبراهيم السيد',1000,'listing_fee','رسوم عرض عقار: شقة 150 م² بالحي الخامس','instapay','pending','TX-2026-1104','heliopolis',2)
) AS v(uid, uname, amt, typ, descr, meth, st, ref, city, ago);
