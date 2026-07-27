-- ============================================================
-- AME Marketing ERP — Combined database setup (fresh project)
-- Paste this whole file into Supabase → SQL Editor → Run once.
-- Generated 2026-07-27 by concatenating migrations in order.
-- ============================================================


-- ┌──────────────────────────────────────────────────────────
-- │ 20260720202621_marketing_packages_schema.sql
-- └──────────────────────────────────────────────────────────

-- Marketing Packages module: core schema
-- Packages are templates (never mutated after use); campaigns are deep clones of a template
-- and can also be created standalone (no source template) for asset-only sales.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles / roles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role text not null default 'sales_rep'
    check (role in ('admin', 'sales_manager', 'sales_rep')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.current_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Master Assets Catalog (feeds the item picker for templates and campaigns)
-- ---------------------------------------------------------------------------

create table public.master_assets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  category text not null,
  unit_type text not null,
  default_cost numeric(14, 2) not null default 0,
  default_price numeric(14, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger master_assets_set_updated_at
  before update on public.master_assets
  for each row execute function public.set_updated_at();

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Package Templates (the reusable definition — never modified after use)
-- ---------------------------------------------------------------------------

create table public.package_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  base_price numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 0,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'archived')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger package_templates_set_updated_at
  before update on public.package_templates
  for each row execute function public.set_updated_at();

create table public.package_template_items (
  id uuid primary key default gen_random_uuid(),
  package_template_id uuid not null references public.package_templates (id) on delete cascade,
  master_asset_id uuid not null references public.master_assets (id),
  quantity numeric(14, 2) not null default 0,
  unit text not null,
  duration text,
  almorshedy_cost numeric(14, 2) not null default 0,
  customer_price numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- derived financials: single source of truth lives in domain/pricing-calculator.ts,
  -- these generated columns mirror it in the DB so reports/exports never drift.
  total_cost numeric(16, 2)
    generated always as (quantity * almorshedy_cost) stored,
  total_revenue numeric(16, 2)
    generated always as (quantity * (customer_price - discount)) stored,
  vat_amount numeric(16, 2)
    generated always as (quantity * (customer_price - discount) * vat_percent / 100) stored,
  grand_total numeric(16, 2)
    generated always as (
      quantity * (customer_price - discount) * (1 + vat_percent / 100)
    ) stored,
  profit numeric(16, 2)
    generated always as (
      quantity * (customer_price - discount) - quantity * almorshedy_cost
    ) stored,
  profit_margin numeric(7, 4)
    generated always as (
      case
        when quantity * (customer_price - discount) = 0 then 0
        else (
          quantity * (customer_price - discount) - quantity * almorshedy_cost
        ) / (quantity * (customer_price - discount))
      end
    ) stored
);

create trigger package_template_items_set_updated_at
  before update on public.package_template_items
  for each row execute function public.set_updated_at();

create index on public.package_template_items (package_template_id);

create table public.package_template_item_branches (
  id uuid primary key default gen_random_uuid(),
  package_template_item_id uuid not null references public.package_template_items (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  quantity numeric(14, 2) not null default 0,
  unique (package_template_item_id, branch_id)
);

create index on public.package_template_item_branches (package_template_item_id);

-- Prevent a branch distribution from exceeding the item's total quantity.
create function public.check_branch_distribution()
returns trigger
language plpgsql
as $$
declare
  item_quantity numeric(14, 2);
  item_column text := tg_argv[0];
  item_table text := tg_argv[1];
  allocated numeric(14, 2);
  item_id uuid;
begin
  item_id := (to_jsonb(new) ->> item_column)::uuid;

  execute format('select quantity from %I where id = $1', item_table)
    into item_quantity
    using item_id;

  execute format(
    'select coalesce(sum(quantity), 0) from %I where %I = $1',
    tg_table_name, item_column
  )
    into allocated
    using item_id;

  if allocated > item_quantity then
    raise exception
      'Branch distribution (%) exceeds item quantity (%) for item %',
      allocated, item_quantity, item_id;
  end if;

  return new;
end;
$$;

create constraint trigger package_template_item_branches_check
  after insert or update on public.package_template_item_branches
  for each row execute function public.check_branch_distribution(
    'package_template_item_id', 'package_template_items'
  );

-- Aggregated totals per template (cross-row sum, so it lives in a view, not a column).
create view public.package_template_totals as
select
  pt.id as package_template_id,
  coalesce(sum(pti.total_cost), 0) as total_cost,
  coalesce(sum(pti.total_revenue), 0) as total_revenue,
  coalesce(sum(pti.vat_amount), 0) as vat_amount,
  coalesce(sum(pti.grand_total), 0) as grand_total,
  coalesce(sum(pti.profit), 0) as profit,
  case
    when coalesce(sum(pti.total_revenue), 0) = 0 then 0
    else coalesce(sum(pti.profit), 0) / sum(pti.total_revenue)
  end as profit_margin
from public.package_templates pt
left join public.package_template_items pti on pti.package_template_id = pt.id
group by pt.id;

-- Remaining (unallocated) quantity per template item, across its branch distributions.
create view public.package_template_item_remaining as
select
  pti.id as package_template_item_id,
  pti.quantity as total_quantity,
  coalesce(sum(ptib.quantity), 0) as allocated_quantity,
  pti.quantity - coalesce(sum(ptib.quantity), 0) as remaining_quantity
from public.package_template_items pti
left join public.package_template_item_branches ptib
  on ptib.package_template_item_id = pti.id
group by pti.id, pti.quantity;

-- ---------------------------------------------------------------------------
-- Campaigns — deep clones of a template (or standalone, source_package_template_id null)
-- ---------------------------------------------------------------------------

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  customer_name text not null,
  source_package_template_id uuid references public.package_templates (id),
  status text not null default 'draft'
    check (status in ('draft', 'active', 'completed', 'cancelled')),
  vat_percent numeric(5, 2) not null default 0,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger campaigns_set_updated_at
  before update on public.campaigns
  for each row execute function public.set_updated_at();

create table public.campaign_items (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  master_asset_id uuid not null references public.master_assets (id),
  source_package_template_item_id uuid references public.package_template_items (id),
  quantity numeric(14, 2) not null default 0,
  unit text not null,
  duration text,
  almorshedy_cost numeric(14, 2) not null default 0,
  customer_price numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  total_cost numeric(16, 2)
    generated always as (quantity * almorshedy_cost) stored,
  total_revenue numeric(16, 2)
    generated always as (quantity * (customer_price - discount)) stored,
  vat_amount numeric(16, 2)
    generated always as (quantity * (customer_price - discount) * vat_percent / 100) stored,
  grand_total numeric(16, 2)
    generated always as (
      quantity * (customer_price - discount) * (1 + vat_percent / 100)
    ) stored,
  profit numeric(16, 2)
    generated always as (
      quantity * (customer_price - discount) - quantity * almorshedy_cost
    ) stored,
  profit_margin numeric(7, 4)
    generated always as (
      case
        when quantity * (customer_price - discount) = 0 then 0
        else (
          quantity * (customer_price - discount) - quantity * almorshedy_cost
        ) / (quantity * (customer_price - discount))
      end
    ) stored
);

create trigger campaign_items_set_updated_at
  before update on public.campaign_items
  for each row execute function public.set_updated_at();

create index on public.campaign_items (campaign_id);

create table public.campaign_item_branches (
  id uuid primary key default gen_random_uuid(),
  campaign_item_id uuid not null references public.campaign_items (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  quantity numeric(14, 2) not null default 0,
  unique (campaign_item_id, branch_id)
);

create index on public.campaign_item_branches (campaign_item_id);

create constraint trigger campaign_item_branches_check
  after insert or update on public.campaign_item_branches
  for each row execute function public.check_branch_distribution(
    'campaign_item_id', 'campaign_items'
  );

create view public.campaign_totals as
select
  c.id as campaign_id,
  coalesce(sum(ci.total_cost), 0) as total_cost,
  coalesce(sum(ci.total_revenue), 0) as total_revenue,
  coalesce(sum(ci.vat_amount), 0) as vat_amount,
  coalesce(sum(ci.grand_total), 0) as grand_total,
  coalesce(sum(ci.profit), 0) as profit,
  case
    when coalesce(sum(ci.total_revenue), 0) = 0 then 0
    else coalesce(sum(ci.profit), 0) / sum(ci.total_revenue)
  end as profit_margin
from public.campaigns c
left join public.campaign_items ci on ci.campaign_id = c.id
group by c.id;

create view public.campaign_item_remaining as
select
  ci.id as campaign_item_id,
  ci.quantity as total_quantity,
  coalesce(sum(cib.quantity), 0) as allocated_quantity,
  ci.quantity - coalesce(sum(cib.quantity), 0) as remaining_quantity
from public.campaign_items ci
left join public.campaign_item_branches cib on cib.campaign_item_id = ci.id
group by ci.id, ci.quantity;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete', 'duplicate')),
  actor_id uuid references public.profiles (id),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index on public.audit_logs (entity_type, entity_id);


-- ┌──────────────────────────────────────────────────────────
-- │ 20260720202622_marketing_packages_rls.sql
-- └──────────────────────────────────────────────────────────

-- Row Level Security for the Marketing Packages module.
-- Read access: any authenticated user. Write access to templates/catalog: admin + sales_manager.
-- Campaigns: any authenticated role can create/edit (sales reps work campaigns day to day).
-- Cost-field edits are further restricted by trigger (see below) as defense in depth,
-- since RLS alone is row-level, not column-level.

alter table public.profiles enable row level security;
alter table public.master_assets enable row level security;
alter table public.branches enable row level security;
alter table public.package_templates enable row level security;
alter table public.package_template_items enable row level security;
alter table public.package_template_item_branches enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_items enable row level security;
alter table public.campaign_item_branches enable row level security;
alter table public.audit_logs enable row level security;

-- profiles ------------------------------------------------------------------

create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.current_role() in ('admin', 'sales_manager'));

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- master_assets ---------------------------------------------------------------

create policy "master_assets_select"
  on public.master_assets for select
  to authenticated
  using (true);

create policy "master_assets_write"
  on public.master_assets for all
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'))
  with check (public.current_role() in ('admin', 'sales_manager'));

-- branches --------------------------------------------------------------------

create policy "branches_select"
  on public.branches for select
  to authenticated
  using (true);

create policy "branches_write"
  on public.branches for all
  to authenticated
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- package_templates -------------------------------------------------------------

create policy "package_templates_select"
  on public.package_templates for select
  to authenticated
  using (true);

create policy "package_templates_insert"
  on public.package_templates for insert
  to authenticated
  with check (public.current_role() in ('admin', 'sales_manager'));

create policy "package_templates_update"
  on public.package_templates for update
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'))
  with check (public.current_role() in ('admin', 'sales_manager'));

create policy "package_templates_delete"
  on public.package_templates for delete
  to authenticated
  using (public.current_role() = 'admin');

-- package_template_items / branches ------------------------------------------------

create policy "package_template_items_select"
  on public.package_template_items for select
  to authenticated
  using (true);

create policy "package_template_items_write"
  on public.package_template_items for all
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'))
  with check (public.current_role() in ('admin', 'sales_manager'));

create policy "package_template_item_branches_select"
  on public.package_template_item_branches for select
  to authenticated
  using (true);

create policy "package_template_item_branches_write"
  on public.package_template_item_branches for all
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'))
  with check (public.current_role() in ('admin', 'sales_manager'));

-- campaigns / items / branches (all authenticated roles can operate) ----------------

create policy "campaigns_select"
  on public.campaigns for select
  to authenticated
  using (true);

create policy "campaigns_write"
  on public.campaigns for all
  to authenticated
  using (true)
  with check (true);

create policy "campaign_items_select"
  on public.campaign_items for select
  to authenticated
  using (true);

create policy "campaign_items_write"
  on public.campaign_items for all
  to authenticated
  using (true)
  with check (true);

create policy "campaign_item_branches_select"
  on public.campaign_item_branches for select
  to authenticated
  using (true);

create policy "campaign_item_branches_write"
  on public.campaign_item_branches for all
  to authenticated
  using (true)
  with check (true);

-- audit_logs ----------------------------------------------------------------------

create policy "audit_logs_select"
  on public.audit_logs for select
  to authenticated
  using (public.current_role() in ('admin', 'sales_manager'));

create policy "audit_logs_insert"
  on public.audit_logs for insert
  to authenticated
  with check (actor_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Column-level enforcement: only admin/sales_manager may change cost or the
-- AlMorshedy-facing fields on template items; sales reps may still adjust
-- quantities/customer price/discount on campaign items per their permissions.
-- ---------------------------------------------------------------------------

create function public.enforce_cost_field_permission()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.almorshedy_cost is distinct from old.almorshedy_cost then
    if public.current_role() not in ('admin', 'sales_manager') then
      raise exception 'Only admin or sales_manager may edit AlMorshedy cost';
    end if;
  end if;
  return new;
end;
$$;

create trigger package_template_items_enforce_cost_permission
  before update on public.package_template_items
  for each row execute function public.enforce_cost_field_permission();

create trigger campaign_items_enforce_cost_permission
  before update on public.campaign_items
  for each row execute function public.enforce_cost_field_permission();


-- ┌──────────────────────────────────────────────────────────
-- │ 20260721090001_settings_lookups.sql
-- └──────────────────────────────────────────────────────────

-- Migration A — Dynamic Settings module.
-- Single generic lookup table drives every enum-like value in the ERP so
-- administrators can manage categories/units/types/statuses without a schema
-- change. `lookup_type` names the set; `domain` disambiguates status sets
-- (asset/campaign/contract/invoice/payment) that share lookup_type = 'status'.

create table public.lookup_values (
  id uuid primary key default gen_random_uuid(),
  lookup_type text not null,
  domain text,
  code text not null,
  name_ar text not null,
  name_en text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_system boolean not null default false, -- system rows referenced by app logic; not deletable
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lookup_type, domain, code)
);

create index on public.lookup_values (lookup_type);
create index on public.lookup_values (lookup_type, domain);

create trigger lookup_values_set_updated_at
  before update on public.lookup_values
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------------------
-- Seed. Asset categories/units mirror the distinct values previously stored
-- as free text on master_assets + supabase/seed.sql, so the FK backfill in
-- Migration C matches on code.
-- --------------------------------------------------------------------------

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order, is_system) values
  ('asset_category', 'print',          'المطبوعات والمجلة',        'Print & Magazine',   1, true),
  ('asset_category', 'branded-goods',  'المنتجات الدعائية',        'Branded Goods',      2, true),
  ('asset_category', 'outdoor',        'الإعلانات الخارجية والشاشات', 'Outdoor & Screens', 3, true),
  ('asset_category', 'fleet',          'الأسطول والمواصلات',       'Fleet & Transit',    4, true),
  ('asset_category', 'social',         'وسائل التواصل الاجتماعي',   'Social Media',       5, true),
  ('asset_category', 'digital',        'الحملات الرقمية',          'Digital Campaigns',  6, true);

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order) values
  ('unit', 'edition',   'إصدار',   'Edition',   1),
  ('unit', 'ton',       'طن',      'Ton',       2),
  ('unit', 'unit',      'وحدة',    'Unit',      3),
  ('unit', 'receipt',   'إيصال',   'Receipt',   4),
  ('unit', 'screen',    'شاشة',    'Screen',    5),
  ('unit', 'billboard', 'لوحة',    'Billboard', 6),
  ('unit', 'column',    'عمود',    'Column',    7),
  ('unit', 'wall',      'جدار',    'Wall',      8),
  ('unit', 'gate',      'بوابة',   'Gate',      9),
  ('unit', 'vehicle',   'مركبة',   'Vehicle',   10),
  ('unit', 'post',      'منشور',   'Post',      11),
  ('unit', 'video',     'فيديو',   'Video',     12),
  ('unit', 'message',   'رسالة',   'Message',   13);

-- Asset statuses (spec: Available, Reserved, Inside Campaign, Outside
-- Campaign, Under Maintenance, Archived).
insert into public.lookup_values (lookup_type, domain, code, name_ar, name_en, sort_order, is_system) values
  ('status', 'asset', 'available',        'متاح',          'Available',         1, true),
  ('status', 'asset', 'reserved',         'محجوز',         'Reserved',          2, true),
  ('status', 'asset', 'inside_campaign',  'داخل حملة',     'Inside Campaign',   3, true),
  ('status', 'asset', 'outside_campaign', 'خارج حملة',     'Outside Campaign',  4, true),
  ('status', 'asset', 'under_maintenance','تحت الصيانة',   'Under Maintenance', 5, true),
  ('status', 'asset', 'archived',         'مؤرشف',         'Archived',          6, true);

insert into public.lookup_values (lookup_type, domain, code, name_ar, name_en, sort_order, is_system) values
  ('status', 'company',  'active',    'نشط',     'Active',    1, true),
  ('status', 'company',  'inactive',  'غير نشط', 'Inactive',  2, true),
  ('status', 'company',  'prospect',  'محتمل',   'Prospect',  3, true),
  ('status', 'campaign', 'draft',     'مسودة',   'Draft',     1, true),
  ('status', 'campaign', 'active',    'نشطة',    'Active',    2, true),
  ('status', 'campaign', 'completed', 'مكتملة',  'Completed', 3, true),
  ('status', 'campaign', 'cancelled', 'ملغاة',   'Cancelled', 4, true);

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order) values
  ('company_category', 'retail',      'تجزئة',        'Retail',      1),
  ('company_category', 'fmcg',        'سلع استهلاكية', 'FMCG',        2),
  ('company_category', 'realestate',  'عقارات',       'Real Estate', 3),
  ('company_category', 'services',    'خدمات',        'Services',    4),
  ('company_category', 'other',       'أخرى',         'Other',       5);

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order) values
  ('campaign_type', 'package',     'من باقة',   'From Package',  1),
  ('campaign_type', 'custom',      'مخصصة',     'Custom',        2),
  ('campaign_type', 'standalone',  'أصول منفردة', 'Standalone Assets', 3);

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order) values
  ('payment_method', 'cash',     'نقدي',        'Cash',          1),
  ('payment_method', 'transfer', 'تحويل بنكي',  'Bank Transfer', 2),
  ('payment_method', 'cheque',   'شيك',         'Cheque',        3),
  ('payment_method', 'card',     'بطاقة',       'Card',          4);

insert into public.lookup_values (lookup_type, code, name_ar, name_en, sort_order) values
  ('contract_type', 'annual',    'سنوي',    'Annual',    1),
  ('contract_type', 'seasonal',  'موسمي',   'Seasonal',  2),
  ('contract_type', 'one_time',  'مرة واحدة', 'One-time', 3);

-- --------------------------------------------------------------------------
-- RLS: everyone authenticated reads; only admins manage lookups.
-- --------------------------------------------------------------------------

alter table public.lookup_values enable row level security;

create policy "lookup_values_select"
  on public.lookup_values for select
  to authenticated
  using (true);

create policy "lookup_values_write"
  on public.lookup_values for all
  to authenticated
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');


-- ┌──────────────────────────────────────────────────────────
-- │ 20260721090002_companies_and_asset_refactor.sql
-- └──────────────────────────────────────────────────────────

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


-- ┌──────────────────────────────────────────────────────────
-- │ 20260721090003_campaigns_branch_distribution_financials.sql
-- └──────────────────────────────────────────────────────────

-- Migration D + E + F — Company-owned campaigns, generalized branch
-- distribution, and monthly/annual revenue computed fields.
-- Templates stay immutable; campaigns are clones and fully editable.

-- --------------------------------------------------------------------------
-- D. Campaigns become company-centric. (Table has no rows yet — it was
--    scaffolding for the clone target — so these are safe structural edits.)
-- --------------------------------------------------------------------------

alter table public.campaigns
  add column company_id uuid references public.companies (id) on delete cascade,
  add column campaign_type_id uuid references public.lookup_values (id),
  add column status_id uuid references public.lookup_values (id),
  add column start_date date,
  add column end_date date;

alter table public.campaigns
  drop column customer_name,
  drop column status;

alter table public.campaigns
  alter column company_id set not null;

create index on public.campaigns (company_id);
create index on public.campaigns (source_package_template_id);

-- --------------------------------------------------------------------------
-- E. campaign_items -> campaign_assets; campaign_item_branches ->
--    asset_branch_distribution (with unit, dates, notes).
-- --------------------------------------------------------------------------

drop view if exists public.campaign_totals;
drop view if exists public.campaign_item_remaining;
drop trigger if exists campaign_item_branches_check on public.campaign_item_branches;

alter table public.campaign_items rename to campaign_assets;
alter table public.campaign_item_branches rename to asset_branch_distribution;
alter table public.asset_branch_distribution
  rename column campaign_item_id to campaign_asset_id;

alter table public.asset_branch_distribution
  add column unit_id uuid references public.lookup_values (id),
  add column start_date date,
  add column end_date date,
  add column notes text;

-- Recreate the over-allocation guard against the renamed table/column.
create constraint trigger asset_branch_distribution_check
  after insert or update on public.asset_branch_distribution
  for each row execute function public.check_branch_distribution(
    'campaign_asset_id', 'campaign_assets'
  );

-- --------------------------------------------------------------------------
-- F. Monthly / annual revenue. Postgres forbids a generated column from
--    referencing another generated column, so both derive from base columns.
--    duration_months = 0/null means the revenue is treated as a one-off.
-- --------------------------------------------------------------------------

alter table public.campaign_assets
  add column duration_months numeric(8, 2) not null default 0;

alter table public.campaign_assets
  add column monthly_revenue numeric(16, 2)
    generated always as (
      case
        when duration_months > 0
          then quantity * (customer_price - discount) / duration_months
        else quantity * (customer_price - discount)
      end
    ) stored,
  add column annual_revenue numeric(16, 2)
    generated always as (
      case
        when duration_months > 0
          then quantity * (customer_price - discount) / duration_months * 12
        else quantity * (customer_price - discount) * 12
      end
    ) stored;

-- Recreate aggregate + remaining views against the renamed table.
create view public.campaign_totals as
select
  c.id as campaign_id,
  coalesce(sum(ca.total_cost), 0) as total_cost,
  coalesce(sum(ca.total_revenue), 0) as total_revenue,
  coalesce(sum(ca.vat_amount), 0) as vat_amount,
  coalesce(sum(ca.grand_total), 0) as grand_total,
  coalesce(sum(ca.profit), 0) as profit,
  coalesce(sum(ca.monthly_revenue), 0) as monthly_revenue,
  coalesce(sum(ca.annual_revenue), 0) as annual_revenue,
  case
    when coalesce(sum(ca.total_revenue), 0) = 0 then 0
    else coalesce(sum(ca.profit), 0) / sum(ca.total_revenue)
  end as profit_margin
from public.campaigns c
left join public.campaign_assets ca on ca.campaign_id = c.id
group by c.id;

create view public.campaign_asset_remaining as
select
  ca.id as campaign_asset_id,
  ca.quantity as total_quantity,
  coalesce(sum(abd.quantity), 0) as allocated_quantity,
  ca.quantity - coalesce(sum(abd.quantity), 0) as remaining_quantity
from public.campaign_assets ca
left join public.asset_branch_distribution abd
  on abd.campaign_asset_id = ca.id
group by ca.id, ca.quantity;

-- Company-level rollup for the dashboard (live aggregate across campaigns).
create view public.company_totals as
select
  co.id as company_id,
  count(distinct c.id) as campaign_count,
  coalesce(sum(ca.total_revenue), 0) as total_revenue,
  coalesce(sum(ca.total_cost), 0) as total_cost,
  coalesce(sum(ca.profit), 0) as profit,
  coalesce(sum(ca.annual_revenue), 0) as annual_revenue
from public.companies co
left join public.campaigns c on c.company_id = co.id
left join public.campaign_assets ca on ca.campaign_id = c.id
group by co.id;


-- ┌──────────────────────────────────────────────────────────
-- │ 20260721130000_enterprise_erp_v3.sql
-- └──────────────────────────────────────────────────────────

-- Migration 20260721130000: Enterprise ERP V3
-- Adds Company 360° Core, Spatial Hierarchy (Floors/Zones), Company Categories,
-- Independent Reservations, 3 Asset Allocation Types, Egyptian WHT,
-- Invoicing, Partial Billing, Payments, Installments, Over-time Revenue Recognition,
-- Configurable Role-Based Approvals, and Company 360° Aggregated Read View.

-- 1. Company Categories (Default 7 + Reusable Custom)
create table if not exists public.company_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  is_system boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.company_categories (code, name_ar, name_en, is_system) values
  ('appliances_elec', 'الأجهزة الكهربائية', 'Electrical Appliances', true),
  ('appliances_home', 'الأجهزة المنزلية',   'Home Appliances',       true),
  ('furniture',       'الأثاث',           'Furniture',             true),
  ('furnishing',      'المفروشات المنزلية', 'Home Furnishing',       true),
  ('clothing',        'الملابس',          'Clothing',              true),
  ('cosmetics',       'مستحضرات التجميل', 'Cosmetics',             true),
  ('other',           'أخرى',            'Other',                 true)
on conflict (code) do nothing;

-- 2. Spatial Sub-locations: Floors and Zones
create table if not exists public.floors (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  unique (branch_id, code)
);

create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  floor_id uuid not null references public.floors (id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  unique (floor_id, code)
);

-- Update companies table for default WHT rate and tax metadata
alter table public.companies
  add column if not exists tax_number text,
  add column if not exists commercial_register text,
  add column if not exists credit_limit numeric(16, 2) not null default 0,
  add column if not exists default_wht_rate numeric(5, 2) not null default 1.00;

-- Update master_assets for spatial hierarchy & allocation types
alter table public.master_assets
  add column if not exists allocation_type text not null default 'exclusive' check (allocation_type in ('exclusive', 'consumable', 'distributable')),
  add column if not exists internal_cost numeric(14, 2) not null default 0,
  add column if not exists floor_id uuid references public.floors (id),
  add column if not exists zone_id uuid references public.zones (id);

-- Maintenance Blocks Table
create table if not exists public.asset_maintenance_blocks (
  id uuid primary key default gen_random_uuid(),
  master_asset_id uuid not null references public.master_assets (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- 3. Commercial Agreements (OPTIONAL)
create table if not exists public.agreements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  total_value numeric(16, 2) not null default 0,
  status text not null default 'draft' check (status in ('draft', 'active', 'expired', 'terminated')),
  terms_and_conditions text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add optional agreement_id to campaigns
alter table public.campaigns
  add column if not exists agreement_id uuid references public.agreements (id) on delete set null;

-- 4. Independent Asset Reservations & Centralized Financial Engine
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  agreement_id uuid references public.agreements (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  master_asset_id uuid not null references public.master_assets (id),
  reserved_by uuid not null references public.profiles (id),
  quantity numeric(14, 2) not null default 1,
  unit text not null,
  start_date date not null,
  end_date date not null,
  duration_months numeric(8, 2) not null default 0,
  
  internal_cost numeric(14, 2) not null default 0,
  selling_price numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 14.00,
  additional_tax numeric(14, 2) not null default 0,
  additional_fee numeric(14, 2) not null default 0,
  
  reservation_type text not null default 'soft_hold' check (reservation_type in ('soft_hold', 'hard_booking')),
  status text not null default 'active' check (status in ('active', 'expired', 'converted', 'cancelled')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  total_selling_price numeric(16, 2) generated always as (quantity * selling_price) stored,
  net_selling_price numeric(16, 2) generated always as (quantity * (selling_price - discount)) stored,
  vat_amount numeric(16, 2) generated always as (quantity * (selling_price - discount) * vat_percent / 100) stored,
  reservation_total numeric(16, 2) generated always as (
    (quantity * (selling_price - discount)) + 
    (quantity * (selling_price - discount) * vat_percent / 100) + 
    additional_tax + additional_fee
  ) stored,
  total_internal_cost numeric(16, 2) generated always as (quantity * internal_cost) stored,
  profit numeric(16, 2) generated always as (
    (quantity * (selling_price - discount)) - (quantity * internal_cost)
  ) stored,
  profit_margin numeric(7, 4) generated always as (
    case
      when quantity * (selling_price - discount) = 0 then 0
      else ((quantity * (selling_price - discount)) - (quantity * internal_cost)) / (quantity * (selling_price - discount))
    end
  ) stored,
  monthly_revenue numeric(16, 2) generated always as (
    case
      when duration_months > 0 then quantity * (selling_price - discount) / duration_months
      else quantity * (selling_price - discount)
    end
  ) stored,
  annual_revenue numeric(16, 2) generated always as (
    case
      when duration_months > 0 then (quantity * (selling_price - discount) / duration_months) * 12
      else quantity * (selling_price - discount) * 12
    end
  ) stored,
  check (end_date >= start_date)
);

-- 5. Branch Distributions
create table if not exists public.branch_distributions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  allocated_quantity numeric(14, 2) not null default 0,
  start_date date,
  end_date date,
  notes text,
  created_at timestamptz not null default now(),
  unique (reservation_id, branch_id)
);

-- Validation Trigger: Distributable Assets MUST satisfy Reserved Qty >= Sum(Distributed Qty)
create or replace function public.validate_branch_distribution()
returns trigger language plpgsql as $$
declare
  target_res record;
  sum_allocated numeric(14, 2);
begin
  select r.quantity, ma.allocation_type into target_res
  from public.reservations r
  join public.master_assets ma on ma.id = r.master_asset_id
  where r.id = new.reservation_id;

  select coalesce(sum(allocated_quantity), 0) into sum_allocated
  from public.branch_distributions
  where reservation_id = new.reservation_id;

  if target_res.allocation_type = 'distributable' and sum_allocated > target_res.quantity then
    raise exception 'Distributable asset allocated quantity (%) exceeds reserved total quantity (%)', sum_allocated, target_res.quantity;
  elsif target_res.allocation_type = 'exclusive' and sum_allocated > 1 then
    raise exception 'Exclusive asset cannot be allocated to multiple branches exceeding quantity 1';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_branch_distribution on public.branch_distributions;
create trigger trg_validate_branch_distribution
  after insert or update on public.branch_distributions
  for each row execute function public.validate_branch_distribution();

-- 6. Legal Contracts
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  contract_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  agreement_id uuid references public.agreements (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  title text not null,
  start_date date not null,
  end_date date not null,
  contract_value numeric(16, 2) not null default 0,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'terminated')),
  signed_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Invoices, Partial Billing & Egyptian WHT
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  contract_id uuid references public.contracts (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  reservation_id uuid references public.reservations (id) on delete set null,
  type text not null default 'tax_invoice' check (type in ('tax_invoice', 'credit_note', 'debit_note', 'refund')),
  issue_date date not null default CURRENT_DATE,
  due_date date not null,
  
  subtotal numeric(16, 2) not null default 0,
  total_discount numeric(16, 2) not null default 0,
  net_amount numeric(16, 2) not null default 0,
  vat_amount numeric(16, 2) not null default 0,
  additional_tax numeric(16, 2) not null default 0,
  additional_fee numeric(16, 2) not null default 0,
  wht_rate numeric(5, 2) not null default 0,
  wht_amount numeric(16, 2) not null default 0,
  total_payable numeric(16, 2) not null default 0,
  
  billing_status text not null default 'unpaid' check (billing_status in ('unpaid', 'partially_paid', 'paid', 'cancelled')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  quantity numeric(14, 2) not null default 1,
  unit_price numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0,
  net_price numeric(16, 2) generated always as (quantity * (unit_price - discount)) stored,
  created_at timestamptz not null default now()
);

-- 8. Payment Plans, Installments & Payments (WHT Tracking)
create table if not exists public.payment_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  contract_id uuid references public.contracts (id) on delete cascade,
  total_amount numeric(16, 2) not null default 0,
  number_of_installments integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.installments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  payment_plan_id uuid references public.payment_plans (id) on delete cascade,
  invoice_id uuid references public.invoices (id) on delete set null,
  installment_number integer not null,
  due_date date not null,
  amount numeric(16, 2) not null default 0,
  paid_amount numeric(16, 2) not null default 0,
  remaining_amount numeric(16, 2) generated always as (amount - paid_amount) stored,
  status text not null default 'pending' check (status in ('pending', 'partially_paid', 'paid', 'overdue')),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  invoice_id uuid references public.invoices (id) on delete set null,
  installment_id uuid references public.installments (id) on delete set null,
  payment_type text not null default 'direct' check (payment_type in ('direct', 'installment', 'percentage_of_sales')),
  payment_method text not null check (payment_method in ('cash', 'transfer', 'cheque', 'card')),
  gross_amount numeric(16, 2) not null default 0,
  wht_amount numeric(16, 2) not null default 0,
  net_received numeric(16, 2) not null default 0,
  wht_certificate_ref text,
  payment_date date not null default CURRENT_DATE,
  reference_number text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- 9. Over-Time Revenue & Cost Recognition Schedules
create table if not exists public.revenue_recognition_schedules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  reservation_id uuid references public.reservations (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete cascade,
  recognition_year integer not null,
  recognition_month integer not null check (recognition_month between 1 and 12),
  recognized_revenue numeric(16, 2) not null default 0,
  deferred_revenue numeric(16, 2) not null default 0,
  accrued_revenue numeric(16, 2) not null default 0,
  status text not null default 'scheduled' check (status in ('scheduled', 'posted', 'closed')),
  created_at timestamptz not null default now(),
  unique (reservation_id, recognition_year, recognition_month)
);

create table if not exists public.cost_recognition_schedules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  reservation_id uuid references public.reservations (id) on delete cascade,
  recognition_year integer not null,
  recognition_month integer not null check (recognition_month between 1 and 12),
  recognized_cost numeric(16, 2) not null default 0,
  status text not null default 'scheduled' check (status in ('scheduled', 'posted', 'closed')),
  created_at timestamptz not null default now(),
  unique (reservation_id, recognition_year, recognition_month)
);

-- 10. Configurable Approval Rules
create table if not exists public.approval_rules (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('sales_rep', 'sales_manager', 'general_manager', 'admin')),
  max_discount_percent numeric(5, 2) not null default 0,
  max_discount_value numeric(14, 2) not null default 0,
  min_profit_margin_percent numeric(5, 2) not null default 0,
  max_agreement_value numeric(16, 2) not null default 0,
  allowed_payment_terms_days integer not null default 30,
  requires_general_manager boolean not null default false,
  requires_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.approval_rules (role, max_discount_percent, max_discount_value, min_profit_margin_percent, max_agreement_value, requires_general_manager, requires_admin) values
  ('sales_rep',        5.00,  10000.00, 25.00,  100000.00, false, false),
  ('sales_manager',   15.00,  50000.00, 15.00,  500000.00, false, false),
  ('general_manager', 30.00, 200000.00,  8.00, 2000000.00, true,  false),
  ('admin',          100.00, 9999999.00,-100.00,99999999.00, true,  true)
on conflict do nothing;

-- 11. Company 360° Materialized View
create or replace view public.company_360_view as
select
  co.id as company_id,
  co.code as company_code,
  co.name_ar,
  co.name_en,
  cat.name_ar as category_name_ar,
  cat.name_en as category_name_en,
  co.credit_limit,
  co.default_wht_rate,
  
  count(distinct ag.id) as total_agreements,
  count(distinct c.id) as total_campaigns,
  count(distinct r.id) as total_reservations,
  count(distinct ct.id) as total_contracts,
  count(distinct inv.id) as total_invoices,
  
  coalesce(sum(distinct r.net_selling_price), 0) as total_net_revenue,
  coalesce(sum(distinct r.total_internal_cost), 0) as total_internal_cost,
  coalesce(sum(distinct r.profit), 0) as total_profit,
  case
    when coalesce(sum(distinct r.net_selling_price), 0) = 0 then 0
    else coalesce(sum(distinct r.profit), 0) / sum(distinct r.net_selling_price)
  end as overall_margin,
  
  coalesce(sum(distinct inv.total_payable), 0) as total_invoiced,
  coalesce(sum(distinct p.net_received), 0) as total_paid_cash,
  coalesce(sum(distinct p.wht_amount), 0) as total_wht_withheld,
  coalesce(sum(distinct inv.total_payable), 0) - coalesce(sum(distinct p.net_received), 0) - coalesce(sum(distinct p.wht_amount), 0) as outstanding_balance

from public.companies co
join public.company_categories cat on cat.id = co.category_id
left join public.agreements ag on ag.company_id = co.id
left join public.campaigns c on c.company_id = co.id
left join public.reservations r on r.company_id = co.id
left join public.contracts ct on ct.company_id = co.id
left join public.invoices inv on inv.company_id = co.id
left join public.payments p on p.company_id = co.id
group by co.id, cat.name_ar, cat.name_en;


-- ┌──────────────────────────────────────────────────────────
-- │ 20260727000001_marketing_calendar_schema.sql
-- └──────────────────────────────────────────────────────────

-- ============================================================
-- Migration 20260727000001: تقويم حملات التسويق المؤسسي
-- Marketing Campaign Calendar 2026-2027
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Extend profiles.role to include the new calendar roles
-- ────────────────────────────────────────────────────────────
-- Drop the old check constraint and re-create it with new roles
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (
    role IN (
      'admin',
      'sales_manager',
      'sales_rep',
      'marketing_user',
      'financial_manager',
      'top_management'
    )
  );

-- ────────────────────────────────────────────────────────────
-- 2. تقويم الحملات (Calendar Campaigns)
--    Marketing campaigns scheduled on the calendar
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.calendar_campaigns (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title         text NOT NULL,
  start_date    date NOT NULL,
  end_date      date NOT NULL,
  -- Multi-select elements stored as text array
  elements      text[] NOT NULL DEFAULT '{}',
  description   text,
  color_code    text NOT NULL DEFAULT '#6366F1',
  created_by    uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT calendar_campaigns_date_check CHECK (end_date >= start_date)
);

CREATE TRIGGER calendar_campaigns_set_updated_at
  BEFORE UPDATE ON public.calendar_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX ON public.calendar_campaigns (start_date, end_date);

-- ────────────────────────────────────────────────────────────
-- 3. أحداث التقويم (Calendar Events)
--    Non-mutable system events: weekends, holidays, school seasons
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  start_date  date NOT NULL,
  end_date    date NOT NULL,
  event_type  text NOT NULL CHECK (
                event_type IN ('weekend', 'official_holiday', 'school_season')
              ),
  color_code  text NOT NULL DEFAULT '#10B981',
  is_system   boolean NOT NULL DEFAULT false,  -- system events cannot be deleted by non-admins
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT calendar_events_date_check CHECK (end_date >= start_date)
);

CREATE INDEX ON public.calendar_events (start_date, end_date);
CREATE INDEX ON public.calendar_events (event_type);

-- ────────────────────────────────────────────────────────────
-- 4. طلبات التعديل (Change Requests)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.change_requests (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id              uuid NOT NULL REFERENCES public.calendar_campaigns (id) ON DELETE CASCADE,
  submitted_by             uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  request_details          text NOT NULL,
  admin_comment            text,
  finance_approved         boolean NOT NULL DEFAULT false,
  top_management_approved  boolean NOT NULL DEFAULT false,
  status                   text NOT NULL DEFAULT 'pending' CHECK (
                             status IN ('pending', 'partial_approval', 'approved', 'rejected')
                           ),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER change_requests_set_updated_at
  BEFORE UPDATE ON public.change_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX ON public.change_requests (campaign_id);
CREATE INDEX ON public.change_requests (status);

-- Auto-update status when both approvals are granted
CREATE OR REPLACE FUNCTION public.auto_approve_change_request()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.finance_approved = true AND NEW.top_management_approved = true THEN
    NEW.status := 'approved';
  ELSIF NEW.finance_approved = true OR NEW.top_management_approved = true THEN
    -- Only update to partial if currently pending
    IF NEW.status = 'pending' THEN
      NEW.status := 'partial_approval';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER change_requests_auto_approve
  BEFORE UPDATE ON public.change_requests
  FOR EACH ROW EXECUTE FUNCTION public.auto_approve_change_request();

-- ────────────────────────────────────────────────────────────
-- 5. التعليقات (Comments)
--    Polymorphic: attached to 'campaign' or 'change_request'
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.calendar_comments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type   text NOT NULL CHECK (entity_type IN ('campaign', 'change_request')),
  entity_id     uuid NOT NULL,
  user_id       uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  comment_text  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON public.calendar_comments (entity_type, entity_id);

-- ════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ════════════════════════════════════════════════════════════

ALTER TABLE public.calendar_campaigns   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.change_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_comments    ENABLE ROW LEVEL SECURITY;

-- Helper: is caller at least a given role?
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ── calendar_campaigns ──────────────────────────────────────
-- READ: everyone authenticated
CREATE POLICY "cal_campaigns_select" ON public.calendar_campaigns
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- INSERT / UPDATE / DELETE: admin only
CREATE POLICY "cal_campaigns_insert" ON public.calendar_campaigns
  FOR INSERT WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY "cal_campaigns_update" ON public.calendar_campaigns
  FOR UPDATE USING (public.current_user_role() = 'admin');

CREATE POLICY "cal_campaigns_delete" ON public.calendar_campaigns
  FOR DELETE USING (public.current_user_role() = 'admin');

-- ── calendar_events ─────────────────────────────────────────
CREATE POLICY "cal_events_select" ON public.calendar_events
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "cal_events_insert" ON public.calendar_events
  FOR INSERT WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY "cal_events_update" ON public.calendar_events
  FOR UPDATE USING (
    public.current_user_role() = 'admin'
    AND (is_system = false OR public.current_user_role() = 'admin')
  );

CREATE POLICY "cal_events_delete" ON public.calendar_events
  FOR DELETE USING (public.current_user_role() = 'admin' AND is_system = false);

-- ── change_requests ──────────────────────────────────────────
-- SELECT: everyone
CREATE POLICY "change_requests_select" ON public.change_requests
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- INSERT: marketing_user and admin
CREATE POLICY "change_requests_insert" ON public.change_requests
  FOR INSERT WITH CHECK (
    public.current_user_role() IN ('admin', 'marketing_user')
  );

-- UPDATE: admin can update admin_comment and status
--         financial_manager can update finance_approved
--         top_management can update top_management_approved
CREATE POLICY "change_requests_update" ON public.change_requests
  FOR UPDATE USING (
    public.current_user_role() IN ('admin', 'financial_manager', 'top_management', 'marketing_user')
  );

-- ── calendar_comments ────────────────────────────────────────
CREATE POLICY "cal_comments_select" ON public.calendar_comments
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "cal_comments_insert" ON public.calendar_comments
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND public.current_user_role() IN ('admin', 'marketing_user', 'financial_manager', 'top_management')
  );

-- ════════════════════════════════════════════════════════════
-- INITIAL DATA SEEDING
-- ════════════════════════════════════════════════════════════

-- ── Egyptian Official Holidays 2026 ─────────────────────────
INSERT INTO public.calendar_events (title, start_date, end_date, event_type, color_code, is_system) VALUES
  -- عيد الميلاد المجيد (Coptic Christmas)
  ('عيد الميلاد المجيد', '2026-01-07', '2026-01-07', 'official_holiday', '#10B981', true),
  -- ثورة 25 يناير (Revolution Day)
  ('ثورة 25 يناير', '2026-01-25', '2026-01-25', 'official_holiday', '#10B981', true),
  -- شم النسيم (Sham El-Nessim – tentative, day after Coptic Easter)
  ('شم النسيم', '2026-04-13', '2026-04-13', 'official_holiday', '#10B981', true),
  -- عيد الفطر المبارك 2026 (Eid Al-Fitr – ~March 20-22)
  ('عيد الفطر المبارك', '2026-03-20', '2026-03-23', 'official_holiday', '#10B981', true),
  -- عيد العمال (Labour Day)
  ('عيد العمال', '2026-05-01', '2026-05-01', 'official_holiday', '#10B981', true),
  -- ثورة 30 يونيو (June 30 Revolution Day)
  ('ثورة 30 يونيو', '2026-06-30', '2026-06-30', 'official_holiday', '#10B981', true),
  -- عيد الأضحى المبارك 2026 (Eid Al-Adha – ~May 27-30)
  ('عيد الأضحى المبارك', '2026-05-27', '2026-05-30', 'official_holiday', '#10B981', true),
  -- رأس السنة الهجرية 2026 (Islamic New Year – ~June 17)
  ('رأس السنة الهجرية', '2026-06-17', '2026-06-17', 'official_holiday', '#10B981', true),
  -- ثورة 23 يوليو (July 23 Revolution Day)
  ('ثورة 23 يوليو', '2026-07-23', '2026-07-23', 'official_holiday', '#10B981', true),
  -- المولد النبوي الشريف 2026 (Prophet's Birthday – ~Aug 26)
  ('المولد النبوي الشريف', '2026-08-26', '2026-08-26', 'official_holiday', '#10B981', true),
  -- القوات المسلحة / 6 أكتوبر (Armed Forces Day)
  ('يوم القوات المسلحة - 6 أكتوبر', '2026-10-06', '2026-10-06', 'official_holiday', '#10B981', true)
ON CONFLICT DO NOTHING;

-- ── Egyptian Official Holidays 2027 ─────────────────────────
INSERT INTO public.calendar_events (title, start_date, end_date, event_type, color_code, is_system) VALUES
  ('عيد الميلاد المجيد', '2027-01-07', '2027-01-07', 'official_holiday', '#10B981', true),
  ('ثورة 25 يناير', '2027-01-25', '2027-01-25', 'official_holiday', '#10B981', true),
  -- عيد الفطر 2027 (Eid Al-Fitr – ~March 9-12)
  ('عيد الفطر المبارك', '2027-03-09', '2027-03-12', 'official_holiday', '#10B981', true),
  ('شم النسيم', '2027-04-05', '2027-04-05', 'official_holiday', '#10B981', true),
  ('عيد العمال', '2027-05-01', '2027-05-01', 'official_holiday', '#10B981', true),
  -- عيد الأضحى 2027 (Eid Al-Adha – ~May 17-20)
  ('عيد الأضحى المبارك', '2027-05-17', '2027-05-20', 'official_holiday', '#10B981', true),
  -- رأس السنة الهجرية 2027 (Islamic New Year – ~June 7)
  ('رأس السنة الهجرية', '2027-06-07', '2027-06-07', 'official_holiday', '#10B981', true),
  ('ثورة 30 يونيو', '2027-06-30', '2027-06-30', 'official_holiday', '#10B981', true),
  ('ثورة 23 يوليو', '2027-07-23', '2027-07-23', 'official_holiday', '#10B981', true),
  -- المولد النبوي 2027 (~August 15)
  ('المولد النبوي الشريف', '2027-08-15', '2027-08-15', 'official_holiday', '#10B981', true),
  ('يوم القوات المسلحة - 6 أكتوبر', '2027-10-06', '2027-10-06', 'official_holiday', '#10B981', true)
ON CONFLICT DO NOTHING;

-- ── Egyptian Academic School Seasons ────────────────────────
-- First Term 2026 (September → January)
INSERT INTO public.calendar_events (title, start_date, end_date, event_type, color_code, is_system) VALUES
  ('الفصل الدراسي الأول 2026-2027', '2026-09-15', '2027-01-15', 'school_season', '#3B82F6', true),
  ('الفصل الدراسي الثاني 2026-2027', '2027-01-25', '2027-06-15', 'school_season', '#3B82F6', true)
ON CONFLICT DO NOTHING;

-- ── Auto-generate Fridays and Saturdays 2026 & 2027 ─────────
DO $$
DECLARE
  curr_date DATE := '2026-01-01';
  end_date DATE := '2027-12-31';
BEGIN
  WHILE curr_date <= end_date LOOP
    -- 5 = Friday, 6 = Saturday in PostgreSQL EXTRACT(DOW)
    IF EXTRACT(DOW FROM curr_date) IN (5, 6) THEN
      INSERT INTO public.calendar_events (title, start_date, end_date, event_type, color_code, is_system)
      VALUES ('عطلة نهاية الأسبوع', curr_date, curr_date, 'weekend', '#F3F4F6', true)
      ON CONFLICT DO NOTHING;
    END IF;
    curr_date := curr_date + 1;
  END LOOP;
END $$;


