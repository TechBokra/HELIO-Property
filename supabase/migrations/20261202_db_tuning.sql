-- is_admin() only reads: STABLE lets Postgres evaluate it once per statement instead of
-- once per row in the policies that call it. Pinning search_path closes the usual
-- SECURITY DEFINER hijack route (a same-named table in another schema).
ALTER FUNCTION public.is_admin() STABLE SET search_path = public, pg_temp;
ALTER FUNCTION public.is_admin(uuid) STABLE SET search_path = public, pg_temp;

-- Two identical indexes on requests (type, created_at DESC): keep one.
DROP INDEX IF EXISTS public.idx_requests_type_created;
