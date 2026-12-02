-- City manager role: runs one city end to end. Every rule below is limited to the manager's
-- own city through can_access_city(), which reads partners.allowed_cities.
-- Also: only the super admin may change the saved role settings (site_content.role_permissions).

-- Listings in the manager's city
DROP POLICY IF EXISTS "City managers manage city properties" ON public.properties;
CREATE POLICY "City managers manage city properties" ON public.properties
    FOR ALL
    USING (current_partner_role() = 'city_manager' AND can_access_city(city_id))
    WITH CHECK (current_partner_role() = 'city_manager' AND can_access_city(city_id));

-- Projects in the manager's city (no delete)
DROP POLICY IF EXISTS "City managers view city projects" ON public.projects;
CREATE POLICY "City managers view city projects" ON public.projects
    FOR SELECT USING (current_partner_role() = 'city_manager' AND can_access_city(city_id));
DROP POLICY IF EXISTS "City managers add city projects" ON public.projects;
CREATE POLICY "City managers add city projects" ON public.projects
    FOR INSERT WITH CHECK (current_partner_role() = 'city_manager' AND can_access_city(city_id));
DROP POLICY IF EXISTS "City managers update city projects" ON public.projects;
CREATE POLICY "City managers update city projects" ON public.projects
    FOR UPDATE
    USING (current_partner_role() = 'city_manager' AND can_access_city(city_id))
    WITH CHECK (current_partner_role() = 'city_manager' AND can_access_city(city_id));

-- Every request type in the manager's city (updating is already allowed to *_manager roles in their cities)
DROP POLICY IF EXISTS "City managers view city requests" ON public.requests;
CREATE POLICY "City managers view city requests" ON public.requests
    FOR SELECT USING (current_partner_role() = 'city_manager' AND can_access_city(city_id));

DROP POLICY IF EXISTS "City managers view city request history" ON public.request_history;
CREATE POLICY "City managers view city request history" ON public.request_history
    FOR SELECT USING (
        current_partner_role() = 'city_manager'
        AND EXISTS (SELECT 1 FROM public.requests r WHERE r.id = request_history.request_id AND can_access_city(r.city_id))
    );

DROP POLICY IF EXISTS "City managers view city finishing quotes" ON public.finishing_quotes;
CREATE POLICY "City managers view city finishing quotes" ON public.finishing_quotes
    FOR SELECT USING (
        current_partner_role() = 'city_manager'
        AND EXISTS (SELECT 1 FROM public.requests r WHERE r.id = finishing_quotes.request_id AND can_access_city(r.city_id))
    );

-- Listing history for the manager's city
DROP POLICY IF EXISTS "City managers view city property history" ON public.property_history;
CREATE POLICY "City managers view city property history" ON public.property_history
    FOR SELECT USING (
        current_partner_role() = 'city_manager'
        AND EXISTS (SELECT 1 FROM public.properties pr WHERE pr.id = property_history.property_id AND can_access_city(pr.city_id))
    );
DROP POLICY IF EXISTS "City managers record city property history" ON public.property_history;
CREATE POLICY "City managers record city property history" ON public.property_history
    FOR INSERT WITH CHECK (
        current_partner_role() = 'city_manager'
        AND EXISTS (SELECT 1 FROM public.properties pr WHERE pr.id = property_history.property_id AND can_access_city(pr.city_id))
    );

-- Accounts working in the manager's city (read only)
DROP POLICY IF EXISTS "City managers view city accounts" ON public.partners;
CREATE POLICY "City managers view city accounts" ON public.partners
    FOR SELECT USING (
        current_partner_role() = 'city_manager'
        AND ('*' = ANY (allowed_cities) OR allowed_cities && current_partner_allowed_cities())
    );

-- Saved role settings: super admin only (reading stays public; the dashboard needs it)
DROP POLICY IF EXISTS "Only super admins write role settings (insert)" ON public.site_content;
CREATE POLICY "Only super admins write role settings (insert)" ON public.site_content
    AS RESTRICTIVE FOR INSERT
    WITH CHECK (key <> 'role_permissions' OR current_partner_role() = 'super_admin');
DROP POLICY IF EXISTS "Only super admins write role settings (update)" ON public.site_content;
CREATE POLICY "Only super admins write role settings (update)" ON public.site_content
    AS RESTRICTIVE FOR UPDATE
    USING (key <> 'role_permissions' OR current_partner_role() = 'super_admin')
    WITH CHECK (key <> 'role_permissions' OR current_partner_role() = 'super_admin');
DROP POLICY IF EXISTS "Only super admins write role settings (delete)" ON public.site_content;
CREATE POLICY "Only super admins write role settings (delete)" ON public.site_content
    AS RESTRICTIVE FOR DELETE
    USING (key <> 'role_permissions' OR current_partner_role() = 'super_admin');

-- Only the super admin may create city manager accounts (same rule as the other staff types)
DO $$
DECLARE d text;
BEGIN
    d := pg_get_functiondef('public.protect_partner_privileged_fields'::regproc);
    IF position('''city_manager''' IN d) = 0 THEN
        d := replace(d, '''customer_relations_manager'', ''listings_manager''',
                        '''customer_relations_manager'', ''listings_manager'', ''city_manager''');
        EXECUTE d;
    END IF;
END $$;
