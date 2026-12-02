-- Privileged database connections (migrations, maintenance) may change request
-- assignment. Website traffic always arrives as anonymous/authenticated and is
-- still checked exactly as before.
CREATE OR REPLACE FUNCTION public.protect_request_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
    v_caller_id UUID := auth.uid();
    v_is_staff BOOLEAN := FALSE;
BEGIN
    IF public.auth_role() = 'service_role'
       OR current_user NOT IN ('authenticated', 'anonymous', 'authenticator') THEN
        RETURN NEW;
    END IF;
    IF v_caller_id IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.partners p
            WHERE p.id = v_caller_id
            AND p.status = 'active'
            AND (p.role = 'super_admin' OR p.role LIKE '%_manager')
        ) INTO v_is_staff;
    END IF;
    IF v_is_staff THEN
        RETURN NEW;
    END IF;
    IF NEW.id IS DISTINCT FROM OLD.id THEN
        RAISE EXCEPTION 'Unauthorized: request ID cannot be altered';
    END IF;
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id THEN
        RAISE EXCEPTION 'Unauthorized: only staff can set or modify customer identity';
    END IF;
    IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
        RAISE EXCEPTION 'Unauthorized: only authorized staff can set or change request assignment';
    END IF;
    IF NEW.type IS DISTINCT FROM OLD.type THEN
        RAISE EXCEPTION 'Unauthorized: request type cannot be altered';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Unauthorized: request creation timestamp cannot be altered';
    END IF;
    RETURN NEW;
END;
$fn$;
