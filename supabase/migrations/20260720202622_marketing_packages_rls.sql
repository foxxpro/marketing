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
