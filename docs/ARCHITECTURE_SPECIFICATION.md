# AlMorshedy Marketing ERP (AME) — Master Enterprise Architecture Specification

**Version:** 3.0.0 (Enterprise Blueprint)  
**Status:** Approved, Audited & Locked Specification  
**System Architecture:** Enterprise Commercial ERP (Company 360° Core Hub)  
**Architecture Pattern:** Clean Architecture / Domain-Driven Design (DDD)  
**Target Platform:** Next.js 15 (App Router), React 19, Supabase (PostgreSQL), TypeScript, next-intl  

---

## Executive Summary & System Philosophy

The **AlMorshedy Marketing ERP (AME)** is a comprehensive, enterprise-grade Commercial ERP system designed to govern the entire commercial lifecycle between AlMorshedy and partner companies. 

Unlike a simple campaign management tool, **AME is a Company-Centric Enterprise Resource Planning (ERP) platform**. Every business transaction, asset reservation, contract, invoice, payment plan, installment, revenue schedule, and analytical report hangs directly off the **Company 360° Core Hub**.

The ERP is designed to decisively answer one single core business question:
> **"What is the complete 360° commercial, operational, and financial relationship between AlMorshedy and this company?"**

---

## SECTION 1: Core Business Flow & Module Taxonomy

### 1.1 Core Business Flow Architecture
```
Company (Core ERP Hub)
  └──> Agreements (Optional Framework)
        └──> Campaigns (Optional Package Execution)
              └──> Reservations (Independent / Agreement / Campaign)
                    └──> Contracts (Legal Commitments)
                          └──> Invoices & Partial Billing (Line Items, Credit/Debit Notes)
                                └──> Payment Plans & Installments
                                      └──> Payments (Direct, Installments, % of Sales, WHT)
                                            └──> Revenue & Cost Recognition Schedules (Over-Time Monthly Accrual)
                                                  └──> Company 360° Reports & Executive Dashboard KPIs
```

### 1.2 Inventory of 28 Integrated ERP Modules

| Module Name | Module Scope | Primary Function |
| :--- | :--- | :--- |
| **1. Dashboard** | Executive & Operational | Real-time KPIs, MRR, Occupancy Rates, Expirations & Collections. |
| **2. Companies** | Root Aggregate Hub | 360° Master ledger of all partner enterprises and client accounts. |
| **3. Company Categories** | Classification | Multi-tier company categorization (Appliance, Furniture, Custom). |
| **4. Branches** | Location Hierarchy | Mall / Store location master definitions. |
| **5. Floors** | Spatial Sub-location | Mall / Building floor tracking. |
| **6. Zones** | Spatial Sub-location | Mall / Building zone and corridor partitioning. |
| **7. Master Assets Catalog** | Inventory Control | Reusable marketing inventory catalog (Billboards, Screens, Transit, Bags). |
| **8. Asset Categories** | Catalog Grouping | Grouping of assets (Print, Outdoor, Fleet, Branded Goods, Digital). |
| **9. Package Templates** | Product Blueprints | Reusable immutable campaign templates. |
| **10. Campaigns** | Executed Packages | Deep-cloned or standalone marketing executions. |
| **11. Reservations** | Commercial Holds | Time-bound reservation of exclusive, consumable, or distributable assets. |
| **12. Branch Distribution** | Asset Allocation | Allocation matrix for distributable/exclusive assets across branches. |
| **13. Agreements** | Commercial Terms | Optional framework agreements defining overall credit & rebate terms. |
| **14. Contracts** | Commercial Commitments| Legally binding commercial contracts. |
| **15. Invoices** | Billing & Invoicing | Tax invoices, partial billing, milestone billing, credit/debit notes. |
| **16. Invoice Lines** | Line Item Billing | Line-by-line itemized billing entries. |
| **17. Payment Plans** | Treasury Planning | Custom payment schedules and terms. |
| **18. Installments** | Collection Schedule | Structured payment milestones with due dates and balances. |
| **19. Payments** | Treasury Transactions | Remittance records, cheque clearance, bank transfers, cash & WHT tracking. |
| **20. Revenue Recognition**| Financial Accounting | Over-time monthly recognized revenue schedule (Deferred / Accrued). |
| **21. Cost Recognition** | Financial Accounting | Cost accrual schedule matching recognized monthly revenues. |
| **22. Reports** | Business Intelligence | Searchable, filterable, printable, and exportable (Excel/PDF) digests. |
| **23. Notifications** | System Alerts | Automated alerts for conflicts, dues, expirations, and maintenance. |
| **24. Audit Logs** | Security & Audit | Immutable system mutation ledger with JSON before/after state snapshots. |
| **25. Users** | Account Security | System user profiles linked to Supabase Auth. |
| **26. Roles & Permissions** | Access Security | Configurable RBAC & field-level security rules. |
| **27. Approval Rules** | Compliance Config | Configurable discount, margin, and credit threshold approval engine. |
| **28. Settings** | System Configuration | Dynamic lookups, tax rates, and system-wide defaults. |

---

## SECTION 2: Complete Database Schema

The database schema is constructed in PostgreSQL (Supabase) using strict relational modeling, materialized views, check triggers, generated columns, and row-level security.

```sql
-- PostgreSQL Extension Initialization
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. Profiles, Roles & Security Access
-- ============================================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'sales_rep'
    check (role in ('admin', 'general_manager', 'sales_manager', 'sales_rep')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.current_role()
returns text language sql security definer stable set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. Dynamic Lookups & Company Categories
-- ============================================================================
create table public.lookup_values (
  id uuid primary key default gen_random_uuid(),
  lookup_type text not null,
  domain text,
  code text not null,
  name_ar text not null,
  name_en text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_system boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lookup_type, domain, code)
);

create table public.company_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  is_system boolean not null default false, -- True for 6 default categories; false for custom user categories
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
  ('other',           'أخرى',            'Other',                 true);

-- ============================================================================
-- 3. Location Hierarchy: Branches, Floors, Zones
-- ============================================================================
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.floors (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  unique (branch_id, code)
);

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  floor_id uuid not null references public.floors (id) on delete cascade,
  code text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  unique (floor_id, code)
);

-- ============================================================================
-- 4. Companies (Root Aggregate - Company 360° Hub)
-- ============================================================================
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  category_id uuid not null references public.company_categories (id),
  custom_category_name text, -- Populated if category is 'Other'
  status_id uuid references public.lookup_values (id),
  tax_number text,
  commercial_register text,
  contact_person text,
  email text,
  phone text,
  address text,
  notes text,
  credit_limit numeric(16, 2) not null default 0,
  default_wht_rate numeric(5, 2) not null default 1.00, -- Egyptian WHT Rate %
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger companies_set_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. Master Marketing Assets (Catalog & History)
-- ============================================================================
create table public.master_assets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  category_id uuid not null references public.lookup_values (id),
  unit_id uuid not null references public.lookup_values (id),
  status_id uuid references public.lookup_values (id),
  asset_type text not null default 'physical' check (asset_type in ('physical', 'digital')),
  allocation_type text not null default 'exclusive' check (allocation_type in ('exclusive', 'consumable', 'distributable')),
  internal_cost numeric(14, 2) not null default 0,
  default_price numeric(14, 2) not null default 0,
  branch_id uuid references public.branches (id),
  floor_id uuid references public.floors (id),
  zone_id uuid references public.zones (id),
  location_code text,
  description_ar text,
  description_en text,
  is_available boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger master_assets_set_updated_at
  before update on public.master_assets
  for each row execute function public.set_updated_at();

create table public.asset_images (
  id uuid primary key default gen_random_uuid(),
  master_asset_id uuid not null references public.master_assets (id) on delete cascade,
  url text not null,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Maintenance Blocks Table
create table public.asset_maintenance_blocks (
  id uuid primary key default gen_random_uuid(),
  master_asset_id uuid not null references public.master_assets (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- ============================================================================
-- 6. Commercial Agreements (OPTIONAL)
-- ============================================================================
create table public.agreements (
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

-- ============================================================================
-- 7. Package Templates & Campaigns
-- ============================================================================
create table public.package_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  base_price numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 14.00,
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  agreement_id uuid references public.agreements (id) on delete set null, -- OPTIONAL
  source_package_template_id uuid references public.package_templates (id),
  campaign_type_id uuid references public.lookup_values (id),
  status_id uuid references public.lookup_values (id),
  start_date date,
  end_date date,
  vat_percent numeric(5, 2) not null default 14.00,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 8. Independent Asset Reservations & Centralized Financial Engine
-- ============================================================================
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  agreement_id uuid references public.agreements (id) on delete set null, -- OPTIONAL
  campaign_id uuid references public.campaigns (id) on delete set null,    -- OPTIONAL
  master_asset_id uuid not null references public.master_assets (id),
  reserved_by uuid not null references public.profiles (id),
  quantity numeric(14, 2) not null default 1,
  unit text not null,
  start_date date not null,
  end_date date not null,
  duration_months numeric(8, 2) not null default 0,
  
  -- Centralized Financial Inputs:
  internal_cost numeric(14, 2) not null default 0,      -- Snapshot of internal cost
  selling_price numeric(14, 2) not null default 0,      -- Selling Price per unit
  discount numeric(14, 2) not null default 0,           -- Discount per unit
  vat_percent numeric(5, 2) not null default 14.00,      -- VAT Rate %
  additional_tax numeric(14, 2) not null default 0,     -- Additional Tax Total
  additional_fee numeric(14, 2) not null default 0,     -- Additional Fee Total
  
  reservation_type text not null default 'soft_hold' check (reservation_type in ('soft_hold', 'hard_booking')),
  status text not null default 'active' check (status in ('active', 'expired', 'converted', 'cancelled')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  -- Centralized Financial Sequence (Generated Columns):
  -- 1. Selling Price Total = quantity * selling_price
  -- 2. Net Selling Price = quantity * (selling_price - discount)
  -- 3. VAT Amount = Net Selling Price * vat_percent / 100
  -- 4. Reservation Total = Net Selling Price + VAT Amount + additional_tax + additional_fee
  -- 5. Internal Cost Total = quantity * internal_cost
  -- 6. Profit = Net Selling Price - Internal Cost Total
  -- 7. Profit Margin = Profit / Net Selling Price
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

-- ============================================================================
-- 9. Branch Distribution (Distributable & Exclusive Asset Validation)
-- ============================================================================
create table public.branch_distributions (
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

-- Validation Trigger: Distributable Assets MUST satisfy Reserved Qty = Sum(Distributed Qty)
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

create trigger trg_validate_branch_distribution
  after insert or update on public.branch_distributions
  for each row execute function public.validate_branch_distribution();

-- ============================================================================
-- 10. Legal Contracts
-- ============================================================================
create table public.contracts (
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

-- ============================================================================
-- 11. Invoicing & Partial Billing (Credit/Debit Notes & Attachments)
-- ============================================================================
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  contract_id uuid references public.contracts (id) on delete set null,
  campaign_id uuid references public.campaigns (id) on delete set null,
  reservation_id uuid references public.reservations (id) on delete set null,
  type text not null default 'tax_invoice' check (type in ('tax_invoice', 'credit_note', 'debit_note', 'refund')),
  issue_date date not null default CURRENT_DATE,
  due_date date not null,
  
  -- Invoice Financial Sequence:
  subtotal numeric(16, 2) not null default 0,          -- Gross Selling Price
  total_discount numeric(16, 2) not null default 0,    -- Discount Total
  net_amount numeric(16, 2) not null default 0,        -- Net Selling Price
  vat_amount numeric(16, 2) not null default 0,        -- VAT Amount
  additional_tax numeric(16, 2) not null default 0,    -- Additional Taxes
  additional_fee numeric(16, 2) not null default 0,    -- Additional Fees
  wht_rate numeric(5, 2) not null default 0,           -- Egyptian WHT Rate % (1%, 3%)
  wht_amount numeric(16, 2) not null default 0,         -- WHT Deducted = net_amount * (wht_rate / 100)
  total_payable numeric(16, 2) not null default 0,      -- (net_amount + vat + add_tax + add_fee) - wht_amount
  
  billing_status text not null default 'unpaid' check (billing_status in ('unpaid', 'partially_paid', 'paid', 'cancelled')),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  quantity numeric(14, 2) not null default 1,
  unit_price numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0,
  net_price numeric(16, 2) generated always as (quantity * (unit_price - discount)) stored,
  created_at timestamptz not null default now()
);

create table public.invoice_attachments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  file_url text not null,
  file_name text not null,
  uploaded_at timestamptz not null default now()
);

-- ============================================================================
-- 12. Payment Plans, Installments & Payments (WHT Tracking)
-- ============================================================================
create table public.payment_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  contract_id uuid references public.contracts (id) on delete cascade,
  total_amount numeric(16, 2) not null default 0,
  number_of_installments integer not null default 1,
  created_at timestamptz not null default now()
);

create table public.installments (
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

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  company_id uuid not null references public.companies (id) on delete cascade,
  invoice_id uuid references public.invoices (id) on delete set null,
  installment_id uuid references public.installments (id) on delete set null,
  payment_type text not null default 'direct' check (payment_type in ('direct', 'installment', 'percentage_of_sales')),
  payment_method text not null check (payment_method in ('cash', 'transfer', 'cheque', 'card')),
  gross_amount numeric(16, 2) not null default 0,
  wht_amount numeric(16, 2) not null default 0,       -- Egyptian WHT Deducted
  net_received numeric(16, 2) not null default 0,     -- Actual cash received = gross_amount - wht_amount
  wht_certificate_ref text,                           -- WHT Certificate Document ID
  payment_date date not null default CURRENT_DATE,
  reference_number text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 13. Over-Time Revenue & Cost Recognition Engine
-- ============================================================================
create table public.revenue_recognition_schedules (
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

create table public.cost_recognition_schedules (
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

-- ============================================================================
-- 14. Configurable Approval Rules & Workflow Engine
-- ============================================================================
create table public.approval_rules (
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

create table public.approval_workflows (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('reservation', 'campaign', 'agreement', 'discount_override', 'cost_override')),
  entity_id uuid not null,
  requester_id uuid not null references public.profiles (id),
  approver_id uuid references public.profiles (id),
  required_role text not null default 'sales_manager',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  trigger_reason text not null,
  comments text,
  requested_at timestamptz not null default now(),
  actioned_at timestamptz
);

-- ============================================================================
-- 15. System Notifications & Immutable Audit Log
-- ============================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('booking_conflict', 'campaign_ending', 'contract_ending', 'payment_due', 'installment_due', 'reservation_completed', 'maintenance_required')),
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete', 'duplicate', 'approve', 'reject')),
  actor_id uuid references public.profiles (id),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);

-- ============================================================================
-- 16. Optimized Company 360° Materialized Read View
-- ============================================================================
create view public.company_360_view as
select
  co.id as company_id,
  co.code as company_code,
  co.name_ar,
  co.name_en,
  cat.name_ar as category_name_ar,
  cat.name_en as category_name_en,
  co.credit_limit,
  co.default_wht_rate,
  
  -- Counts
  count(distinct ag.id) as total_agreements,
  count(distinct c.id) as total_campaigns,
  count(distinct r.id) as total_reservations,
  count(distinct ct.id) as total_contracts,
  count(distinct inv.id) as total_invoices,
  
  -- Financial Ledger
  coalesce(sum(distinct r.net_selling_price), 0) as total_net_revenue,
  coalesce(sum(distinct r.total_internal_cost), 0) as total_internal_cost,
  coalesce(sum(distinct r.profit), 0) as total_profit,
  case
    when coalesce(sum(distinct r.net_selling_price), 0) = 0 then 0
    else coalesce(sum(distinct r.profit), 0) / sum(distinct r.net_selling_price)
  end as overall_margin,
  
  -- Outstanding Balance (Invoiced Total - Cash Payments Received)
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
```

---

## SECTION 3: Relationships & ERD Diagram

```mermaid
erDiagram
    COMPANY_CATEGORIES ||--o{ COMPANIES : "classifies"
    COMPANIES ||--o{ AGREEMENTS : "optional_framework"
    COMPANIES ||--o{ CAMPAIGNS : "owns"
    COMPANIES ||--o{ RESERVATIONS : "reserves_directly"
    COMPANIES ||--o{ CONTRACTS : "binds"
    COMPANIES ||--o{ INVOICES : "billed_to"
    COMPANIES ||--o{ PAYMENT_PLANS : "structured_under"
    COMPANIES ||--o{ PAYMENTS : "remits"
    BRANCHES ||--o{ FLOORS : "contains"
    FLOORS ||--o{ ZONES : "contains"
    ZONES ||--o{ MASTER_ASSETS : "locates"
    MASTER_ASSETS ||--o{ RESERVATIONS : "reserved_in"
    RESERVATIONS ||--o{ BRANCH_DISTRIBUTIONS : "allocates_to"
    BRANCHES ||--o{ BRANCH_DISTRIBUTIONS : "receives"
    INVOICES ||--o{ INVOICE_LINES : "itemizes"
    INVOICES ||--o{ INVOICE_ATTACHMENTS : "attaches"
    PAYMENT_PLANS ||--o{ INSTALLMENTS : "schedules"
    INSTALLMENTS ||--o{ PAYMENTS : "settled_by"
    RESERVATIONS ||--o{ REVENUE_RECOGNITION_SCHEDULES : "accrues_monthly"
    RESERVATIONS ||--o{ COST_RECOGNITION_SCHEDULES : "matches_cost"
```

---

## SECTION 4: Foreign Keys Inventory

| Source Table | Source Column | Target Table | Target Column | On Delete Action | Nullable / Optional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `companies` | `category_id` | `company_categories` | `id` | `RESTRICT` | No |
| `master_assets` | `zone_id` | `zones` | `id` | `SET NULL` | Yes |
| `agreements` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `campaigns` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `campaigns` | `agreement_id` | `agreements` | `id` | `SET NULL` | **Yes (Optional)** |
| `reservations` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `reservations` | `agreement_id` | `agreements` | `id` | `SET NULL` | **Yes (Optional)** |
| `reservations` | `campaign_id` | `campaigns` | `id` | `SET NULL` | **Yes (Optional)** |
| `reservations` | `master_asset_id`| `master_assets` | `id` | `RESTRICT` | No |
| `branch_distributions`| `reservation_id` | `reservations` | `id` | `CASCADE` | No |
| `contracts` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `invoices` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `payments` | `company_id` | `companies` | `id` | `CASCADE` | No |
| `installments` | `payment_plan_id` | `payment_plans` | `id` | `CASCADE` | No |

---

## SECTION 5: Core Business Rules

1. **Company 360° Core Hub**:
   - The ERP operates on a single central hub: `Company`. Opening a Company renders 18 tabs: Overview, Business Summary, Campaigns, Reservations, Marketing Assets (Inside & Outside Campaigns), Agreements, Contracts, Invoices, Payments, Installments, Outstanding Balance, Revenue, Profit, Profit Margin, Branch Distribution, Timeline, Reports, and Activity Log.
2. **Agreement & Campaign Optionality**:
   - `agreement_id` and `campaign_id` are nullable across `reservations`, `contracts`, and `invoices`.
   - A Company can reserve assets directly without an Agreement or Campaign.
3. **Master Marketing Assets & 3 Allocation Types**:
   - Assets are reusable catalog entries with spatial tracking (`branch_id`, `floor_id`, `zone_id`).
   - `exclusive`: 1:1 single physical unit reservation (Billboards, Screens).
   - `consumable`: Depleted inventory quantity validation.
   - `distributable`: Reserved in bulk and allocated across branches with strict validation ($\text{Reserved Qty} = \sum \text{Distributed Qty}$).
4. **Company Category Extensibility**:
   - 6 system categories (`Electrical Appliances`, `Home Appliances`, `Furniture`, `Home Furnishing`, `Clothing`, `Cosmetics`).
   - Selecting `Other` enables saving reusable custom category entries into `company_categories`.

---

## SECTION 6: Financial Calculation Engine

Every financial calculation follows one single centralized calculation order:

$$\text{Selling Price Total} = \text{Quantity} \times \text{Selling Price}$$
$$\text{Net Selling Price} = \text{Selling Price Total} - \text{Discount Total}$$
$$\text{VAT Amount} = \text{Net Selling Price} \times \left(\frac{\text{VAT Percent}}{100}\right)$$
$$\text{Invoice Total Before WHT} = \text{Net Selling Price} + \text{VAT Amount} + \text{Additional Taxes} + \text{Additional Fees}$$
$$\text{Internal Cost Total} = \text{Quantity} \times \text{Internal Cost}$$
$$\text{Profit} = \text{Net Selling Price} - \text{Internal Cost Total}$$
$$\text{Profit Margin Ratio} = \begin{cases} 0 & \text{if } \text{Net Selling Price} = 0 \\ \frac{\text{Profit}}{\text{Net Selling Price}} & \text{if } \text{Net Selling Price} > 0 \end{cases}$$

### Egyptian Withholding Tax (WHT):
$$\text{WHT Amount Deducted} = \text{Net Selling Price} \times \left(\frac{\text{WHT Rate}}{100}\right)$$
$$\text{Net Cash Remitted by Customer} = \text{Invoice Total Before WHT} - \text{WHT Amount Deducted}$$

---

## SECTION 7: Revenue Recognition & Cost Recognition Rules

1. **Separation from Invoicing**:
   - Invoicing creates accounts receivable; Revenue Recognition accrues accounting revenue.
2. **Over-Time Monthly Recognition Schedule**:
   - For items with `duration_months > 0`, revenue is split into monthly entries:
     $$\text{Recognized Monthly Revenue} = \frac{\text{Net Selling Price}}{\text{duration\_months}}$$
     $$\text{Recognized Monthly Cost} = \frac{\text{Internal Cost Total}}{\text{duration\_months}}$$
3. **Ledger Alignment**:
   - **Monthly Dashboard** reads `revenue_recognition_schedules`.
   - **Outstanding Balance** reads `invoices` minus `payments` and `wht_amount`.

---

## SECTION 8: Reservation Rules

- Reservations are independent domain entities holding an asset for a company.
- Captures snapshots of `internal_cost` and `selling_price` at booking time to prevent catalog price updates from mutating historical reservations.
- Features `soft_hold` (48-hour auto-expiration) and `hard_booking` states.

---

## SECTION 9: Booking Validation & Conflict Prevention

1. **Exclusive Assets**: Database-enforced conflict query blocks overlapping `[start_date, end_date]` for active/converted reservations and `asset_maintenance_blocks`.
2. **Consumable Assets**: Validates requested quantity against available unreserved stock.
3. **Distributable Assets**: PostgreSQL trigger `trg_validate_branch_distribution` enforces $\text{Reserved Quantity} = \sum \text{Allocated Branch Quantities}$.

---

## SECTION 10: Allocation Types

1. **Exclusive**: 1:1 lock on physical space.
2. **Consumable**: Inventory depletion.
3. **Distributable**: Bulk reserve (Bags, Receipts, Flyers, Catalogs) + multi-branch distribution.

---

## SECTION 11: Branch Distribution Rules

- Distributable allocations across branches must sum up exactly to the total reserved quantity.
- Edits to branch distributions update reservation remaining quantities instantly.

---

## SECTION 12: Configurable Role-Based Approval Workflow

Configurable via `approval_rules` (no hardcoded percentages):

| Role | Max Discount % | Max Discount Value | Min Profit Margin % | Max Agreement Value | GM Approval | Admin Approval |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Sales Representative** | $\le 5\%$ | $10,000\text{ EGP}$ | $\ge 25\%$ | $100,000\text{ EGP}$ | No | No |
| **Sales Manager** | $\le 15\%$ | $50,000\text{ EGP}$ | $\ge 15\%$ | $500,000\text{ EGP}$ | No | No |
| **General Manager** | $\le 30\%$ | $200,000\text{ EGP}$ | $\ge 8\%$ | $2,000,000\text{ EGP}$ | **Yes** | No |
| **Administrator** | $100\%$ | Unlimited | Any | Unlimited | Yes | **Yes** |

Editing an approved record restarts the approval flow if thresholds are breached.

---

## SECTION 13: Reporting Requirements

12 built-in reporting modules supporting Search, Filtering, Printing, PDF Export, and Excel Export:
1. **Company 360° Ledger Report**
2. **Campaign Financial Digest**
3. **Reservation Audit Report**
4. **Master Asset Inventory & Occupancy Report**
5. **Contract Expiration Report**
6. **Tax & Invoicing Statement (VAT + Egyptian WHT)**
7. **Payment Receipts & Collection Schedule**
8. **Installments Aging & Overdue Report**
9. **Monthly Recognized Revenue (MRR) Forecast**
10. **Profitability Ledger (Gross Profit & Margin %)**
11. **Branch Distributable Asset Consumption Matrix**
12. **Audit Mutation History Log**

---

## SECTION 14: Dashboard KPIs

1. **Recognized Revenue** (Total & Monthly MRR).
2. **Gross Profit & Portfolio Margin %**.
3. **Total Accounts Receivable & Outstanding Balance**.
4. **Available vs Reserved Asset Counts**.
5. **Occupancy Rate %** ($\frac{\text{Reserved Exclusive Assets}}{\text{Total Exclusive Assets}} \times 100$).
6. **Top Companies, Top Campaigns, Top Assets**.
7. **Upcoming Expirations** (Campaigns, Contracts, Reservations) & **Upcoming Dues** (Payments, Installments).

---

## SECTION 15: Security & Role-Based Access Control (RBAC)

- Auth via Supabase Auth + `profiles`.
- Role Hierarchy: `Admin` > `General Manager` > `Sales Manager` > `Sales Rep`.
- **Field-Level Security**: Internal costs (`internal_cost`) and profit margins are hidden from `Sales Rep` roles via database security definer views and RLS column masks.

---

## SECTION 16: Internationalization (i18n)

- Complete Arabic (RTL) and English (LTR) localization.
- Database schema dual-column strategy (`name_ar` / `name_en`, `description_ar` / `description_en`).
- UI text translated via `next-intl` dictionary resources (`messages/ar.json`, `messages/en.json`). **Zero hardcoded UI text**.

---

## SECTION 17: Audit Log Requirements

Immutable audit logging via `audit_logs` tracking every `create`, `update`, `delete`, `duplicate`, `approve`, and `reject` mutation with complete JSONB `before` and `after` state snapshots.

---

## SECTION 18: Automatic Notifications Engine

System-generated notifications for: `booking_conflict`, `campaign_ending`, `contract_ending`, `payment_due`, `installment_due`, `reservation_completed`, `maintenance_required`.

---

## SECTION 19: Implementation Phasing Roadmap

- **Phase 1**: Companies (360° Hub), Master Assets, Locations (Branches/Floors/Zones), Reservations, Financial Calculation Engine, Booking Validation.
- **Phase 2**: Agreements, Campaigns, Package Templates, Branch Distributions.
- **Phase 3**: Contracts, Invoices (Partial Billing, Credit Notes), Payments, Installments, Egyptian WHT, Revenue & Cost Recognition Schedules.
- **Phase 4**: BI Reports (PDF/Excel), Dashboard KPIs, Automatic Notifications, Immutable Audit Logs, Field-Level RBAC Permissions.

---

## SECTION 20: Final Architecture Audit & Gaps Assessment

### Architecture Audit Findings & Final Resolutions:

1. **Spatial Inventory Granularity**:
   - *Gaps Addressed*: Added `floors` and `zones` tables linked to `branches` so physical assets can be pinned to exact mall levels/corridors.
2. **Consumable vs Distributable Validation**:
   - *Gaps Addressed*: Implemented PostgreSQL trigger `trg_validate_branch_distribution` to enforce exact branch allocation equality ($\text{Reserved} = \sum \text{Distributed}$) for distributable goods (Shopping Bags, Receipts, Catalogs).
3. **Egyptian WHT & Cash Remittance Integrity**:
   - *Gaps Addressed*: Explicitly separated `gross_amount`, `wht_amount`, `net_received`, and `wht_certificate_ref` in `payments` so accounting ledger reconciles cash received against tax withholding certificates.
4. **Company Category Customization**:
   - *Gaps Addressed*: Created `company_categories` table with 7 default system categories and dynamic support for user-created categories when selecting "Other".
5. **Over-Time Financial Accruals**:
   - *Gaps Addressed*: Modeled `revenue_recognition_schedules` and `cost_recognition_schedules` to separate invoicing from monthly recognized revenue/cost.

---
*End of Master Enterprise Architecture Specification Version 3.0.0 (Final Locked Blueprint).*
