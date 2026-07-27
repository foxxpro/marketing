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
