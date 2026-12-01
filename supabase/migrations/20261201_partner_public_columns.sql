-- Visitors (anonymous role) can no longer read partner emails or internal fields.
-- Signed-in roles keep full column access (RLS still decides which rows).
-- The app retries anonymous reads with PUBLIC_PARTNER_COLUMNS (services/partners.ts).
revoke select on public.partners from anonymous;
grant select (
    id, name_en, name_ar, description_en, description_ar, image_url, type, role, status,
    subscription_plan, display_type, contact_methods, parent_id, allowed_cities, profile_kind,
    created_at, updated_at
) on public.partners to anonymous;

-- Arabic labels for finishing values used by existing listings.
insert into public.finishing_statuses (id, name_en, name_ar, applicable_to)
select v.id, v.en, v.ar, (select applicable_to from public.finishing_statuses where id = 'fully_finished')
from (values ('super_lux', 'Super Lux', 'سوبر لوكس'), ('ultra_super_lux', 'Ultra Super Lux', 'ألترا سوبر لوكس')) v(id, en, ar)
on conflict (id) do nothing;
