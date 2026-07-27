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
