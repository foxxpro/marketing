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
