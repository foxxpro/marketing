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

