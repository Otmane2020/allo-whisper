-- Allow authenticated users to list only their own non-sensitive store metadata.
-- api_key and api_secret remain inaccessible from the public Data API.

create or replace function public.list_my_stores_safe()
returns table (
  id uuid,
  platform public.store_platform,
  name text,
  domain text,
  access_orders boolean,
  access_products boolean,
  access_pages boolean,
  access_write boolean,
  api_version text,
  status text,
  last_checked_at timestamptz,
  last_error text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.id,
    s.platform,
    s.name,
    s.domain,
    s.access_orders,
    s.access_products,
    s.access_pages,
    s.access_write,
    s.api_version,
    s.status,
    s.last_checked_at,
    s.last_error
  from public.stores s
  where s.user_id = (select auth.uid())
  order by s.created_at asc;
$$;

revoke all on function public.list_my_stores_safe() from public;
grant execute on function public.list_my_stores_safe() to authenticated;
