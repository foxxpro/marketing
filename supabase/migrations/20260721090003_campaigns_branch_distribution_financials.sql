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
