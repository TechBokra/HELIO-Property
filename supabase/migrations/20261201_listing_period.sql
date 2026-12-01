-- Listing period rules (2026-12-01)
--   * start date can never be in the past (today or later, Cairo time); end date must be after start
--   * listings are public only inside their window; expired listings are archived automatically
--   * staff can republish an archived listing for a new period
-- The owner connection (migrations, seeds, cron) skips the
-- "not in the past" checks so historical rows and maintenance jobs keep working.

alter table public.properties
    add column if not exists archived_at timestamptz,
    add column if not exists archive_reason text;

create or replace function public.listing_window_open(p_start timestamptz, p_end timestamptz)
returns boolean
language sql
stable
as $$
    select (p_start is null or p_start <= now()) and (p_end is null or p_end > now())
$$;

create or replace function public.validate_listing_period()
returns trigger
language plpgsql
as $$
declare
    cairo_today date := (now() at time zone 'Africa/Cairo')::date;
begin
    if new.listing_start_date is not null
       and new.listing_end_date is not null
       and new.listing_end_date <= new.listing_start_date then
        raise exception 'LISTING_END_BEFORE_START'
            using errcode = '22023',
                  detail = 'listing_end_date must be after listing_start_date';
    end if;

    -- Privileged connections (owner: migrations, seeds, cron) are exempt from the date-in-past checks.
    if current_user not in ('authenticated', 'anonymous', 'authenticator') then
        return new;
    end if;

    if new.listing_start_date is not null
       and (tg_op = 'INSERT' or new.listing_start_date is distinct from old.listing_start_date)
       and (new.listing_start_date at time zone 'Africa/Cairo')::date < cairo_today then
        raise exception 'LISTING_START_IN_PAST'
            using errcode = '22023',
                  detail = 'listing_start_date cannot be before today';
    end if;

    if new.listing_end_date is not null
       and (tg_op = 'INSERT' or new.listing_end_date is distinct from old.listing_end_date)
       and new.listing_end_date <= now() then
        raise exception 'LISTING_END_IN_PAST'
            using errcode = '22023',
                  detail = 'listing_end_date must be in the future';
    end if;

    return new;
end;
$$;

drop trigger if exists trg_validate_listing_period on public.properties;
create trigger trg_validate_listing_period
    before insert or update of listing_start_date, listing_end_date on public.properties
    for each row execute function public.validate_listing_period();

-- Archive every active listing whose period has ended. Idempotent; returns the number archived.
create or replace function public.archive_expired_listings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
    archived_count integer;
begin
    update public.properties
       set listing_status = 'inactive',
           publication_status = 'archived',
           archived_at = now(),
           archive_reason = 'listing_period_ended',
           updated_at = now()
     where listing_status = 'active'
       and listing_end_date is not null
       and listing_end_date <= now();
    get diagnostics archived_count = row_count;
    return archived_count;
end;
$$;

revoke all on function public.archive_expired_listings() from public;
grant execute on function public.archive_expired_listings() to authenticated;

-- Public visibility: active listings only inside their window (sold stays visible as before).
drop policy if exists "Public properties are viewable by everyone" on public.properties;
create policy "Public properties are viewable by everyone"
    on public.properties
    for select
    using (
        (
            listing_status = 'sold'
            or (listing_status = 'active' and public.listing_window_open(listing_start_date, listing_end_date))
        )
        and exists (select 1 from public.cities c where c.id = properties.city_id and c.is_active = true)
    );

select public.archive_expired_listings();
