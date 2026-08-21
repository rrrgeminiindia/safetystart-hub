-- 1. Move privileged helper functions out of the API-exposed schema
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role); $$;

CREATE OR REPLACE FUNCTION private.is_active_employee(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status = 'active'); $$;

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_active_employee(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_active_employee(uuid) TO authenticated, service_role;

-- Rewrite every policy (app tables + storage) to call the private helpers
DO $do$
DECLARE
  p record;
  new_qual text;
  new_check text;
  role_list text;
  stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('public','storage')
      AND (coalesce(qual,'') || coalesce(with_check,'') ~ '(has_role|is_active_employee)\(')
  LOOP
    new_qual := regexp_replace(coalesce(p.qual,''), '(^|[^.\w])(has_role|is_active_employee)\(', '\1private.\2(', 'g');
    new_check := regexp_replace(coalesce(p.with_check,''), '(^|[^.\w])(has_role|is_active_employee)\(', '\1private.\2(', 'g');
    role_list := array_to_string(p.roles, ', ');

    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);

    stmt := format('CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s',
      p.policyname, p.schemaname, p.tablename,
      CASE WHEN p.permissive = 'PERMISSIVE' THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
      p.cmd, role_list);
    IF p.qual IS NOT NULL THEN stmt := stmt || format(' USING (%s)', new_qual); END IF;
    IF p.with_check IS NOT NULL THEN stmt := stmt || format(' WITH CHECK (%s)', new_check); END IF;
    EXECUTE stmt;
  END LOOP;
END
$do$;

DROP FUNCTION IF EXISTS public.has_role(uuid, public.app_role);
DROP FUNCTION IF EXISTS public.is_active_employee(uuid);

-- 2. Prevent self-elevation of profile status and login-lock fields
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF auth.uid() IS NULL OR private.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  NEW.status := OLD.status;
  NEW.email := OLD.email;
  NEW.failed_login_attempts := OLD.failed_login_attempts;
  NEW.locked_until := OLD.locked_until;
  NEW.id := OLD.id;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.protect_profile_columns() FROM PUBLIC, authenticated, anon;

DROP TRIGGER IF EXISTS protect_profile_columns_trg ON public.profiles;
CREATE TRIGGER protect_profile_columns_trg
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

-- 3. Scoped employee read access to test questions, without exposing answers
REVOKE SELECT ON public.test_questions FROM authenticated;
GRANT SELECT (id, test_id, question, option_a, option_b, option_c, option_d, created_at)
  ON public.test_questions TO authenticated;

DROP POLICY IF EXISTS test_questions_employee_read ON public.test_questions;
CREATE POLICY test_questions_employee_read ON public.test_questions
FOR SELECT TO authenticated
USING (
  private.is_active_employee(auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.tests t
    JOIN public.modules m ON m.id = t.module_id
    WHERE t.id = test_questions.test_id AND t.is_published AND m.is_published
  )
);
