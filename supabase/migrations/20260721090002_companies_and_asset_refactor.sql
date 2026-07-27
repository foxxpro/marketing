-- Migration B + C — Companies (root aggregate) and Master Marketing Assets refactor.

-- --------------------------------------------------------------------------
-- B. Companies: the new root of the ERP. Campaigns and all financial
--    documents hang off company_id.
-- --------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  category_id uuid references public.lookup_values (id),
  status_id uuid references public.lookup_values (id),
  contact_person text,
  email text,
  phone text,
  address text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.companies (category_id);
create index on public.companies (status_id);

create trigger companies_set_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------------------
-- C. Master Marketing Assets: repoint category/unit to lookups, add
--    asset type, status, physical location tracking, and image support.
-- --------------------------------------------------------------------------

alter table public.master_assets
  add column category_id uuid references public.lookup_values (id),
  add column unit_id uuid references public.lookup_values (id),
  add column status_id uuid references public.lookup_values (id),
  add column asset_type text not null default 'physical'
    check (asset_type in ('physical', 'digital')),
  add column mall text,
  add column branch_id uuid references public.branches (id),
  add column floor text,
  add column zone text,
  add column location_code text,
  add column description_ar text,
  add column description_en text,
  add column is_available boolean not null default true;

-- Backfill FK columns from the existing free-text category / unit_type,
-- matching on lookup code (seeded in Migration A).
update public.master_assets ma
  set category_id = lv.id
  from public.lookup_values lv
  where lv.lookup_type = 'asset_category'
    and lv.code = ma.category;

update public.master_assets ma
  set unit_id = lv.id
  from public.lookup_values lv
  where lv.lookup_type = 'unit'
    and lv.code = ma.unit_type;

-- Default every existing asset to the 'available' status.
update public.master_assets ma
  set status_id = lv.id
  from public.lookup_values lv
  where lv.lookup_type = 'status'
    and lv.domain = 'asset'
    and lv.code = 'available';

alter table public.master_assets
  alter column category_id set not null,
  alter column unit_id set not null;

-- Drop the now-redundant free-text columns.
alter table public.master_assets
  drop column category,
  drop column unit_type;

-- Multiple images per physical asset (URLs point at a Supabase Storage bucket).
create table public.asset_images (
  id uuid primary key default gen_random_uuid(),
  master_asset_id uuid not null references public.master_assets (id) on delete cascade,
  url text not null,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index on public.asset_images (master_asset_id);

-- --------------------------------------------------------------------------
-- RLS for the new tables (same pattern as the existing module).
-- --------------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.asset_images enable row level security;

create policy "companies_select"
  on public.companies for select
  to authenticated
  using (true);

create policy "companies_write"
  on public.companies for all
  to authenticated
  using (true)
  with check (true);

create policy "asset_images_select"
  on public.asset_images for select
  to authenticated
  using (true);

create policy "asset_images_write"
  on public.asset_images for all
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'))
  with check (public.current_role() in ('admin', 'sales_manager'));
