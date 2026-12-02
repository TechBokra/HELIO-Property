-- The public partner list showed every active account, including staff (managers,
-- the super admin), system accounts and customers. Visitors and customers now see
-- business accounts only; staff keep seeing everyone, as before.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.partners;
CREATE POLICY "Public profiles are viewable by everyone" ON public.partners
    FOR SELECT
    USING (
        status = 'active'
        AND (
            type IN ('developer', 'agency', 'finishing')
            OR public.current_partner_role() IN ('super_admin', 'system_admin')
            OR public.current_partner_role() LIKE '%\_manager'
        )
    );
