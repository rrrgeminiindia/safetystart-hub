-- ENUMS
CREATE TYPE public.app_role AS ENUM ('admin', 'employee');
CREATE TYPE public.account_status AS ENUM ('pending', 'active', 'blocked');
CREATE TYPE public.video_provider AS ENUM ('youtube', 'vimeo', 'mp4', 'embed', 'other');

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  status public.account_status NOT NULL DEFAULT 'pending',
  last_active_at timestamptz,
  failed_login_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- USER ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ADMIN ALLOWLIST (emails auto-granted admin on verified signup)
CREATE TABLE public.admin_allowlist (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_allowlist TO authenticated;
GRANT ALL ON public.admin_allowlist TO service_role;
ALTER TABLE public.admin_allowlist ENABLE ROW LEVEL SECURITY;

-- HELPERS
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_active_employee(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status = 'active');
$$;

-- PROFILE + ROLE BOOTSTRAP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  is_admin boolean;
BEGIN
  is_admin := NEW.email_confirmed_at IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_allowlist a WHERE lower(a.email) = lower(NEW.email)
  );

  INSERT INTO public.profiles (id, full_name, email, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.email,
    CASE WHEN is_admin THEN 'active'::public.account_status ELSE 'pending'::public.account_status END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, CASE WHEN is_admin THEN 'admin'::public.app_role ELSE 'employee'::public.app_role END)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.grant_admin_on_verify()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_allowlist a WHERE lower(a.email) = lower(NEW.email)
  ) THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
    UPDATE public.profiles SET status = 'active' WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_confirmed
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW
WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.grant_admin_on_verify();

-- PROFILE / ROLE POLICIES
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_admin_update" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "profiles_admin_delete" ON public.profiles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin_allowlist_admin_read" ON public.admin_allowlist FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- COURSE SETTINGS
CREATE TABLE public.course_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_title text NOT NULL DEFAULT 'Safety and Precautions',
  description text NOT NULL DEFAULT '',
  training_deadline_date date,
  pass_score integer NOT NULL DEFAULT 75,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_settings TO authenticated;
GRANT ALL ON public.course_settings TO service_role;
ALTER TABLE public.course_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "course_settings_read" ON public.course_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "course_settings_admin_write" ON public.course_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- MODULES
CREATE TABLE public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  order_number integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.modules TO authenticated;
GRANT ALL ON public.modules TO service_role;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "modules_read" ON public.modules FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR (is_published AND public.is_active_employee(auth.uid())));
CREATE POLICY "modules_admin_write" ON public.modules FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- LESSONS
CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  video_provider public.video_provider NOT NULL DEFAULT 'youtube',
  video_url text,
  video_embed_url text,
  notes text NOT NULL DEFAULT '',
  pdf_url text,
  order_number integer NOT NULL DEFAULT 1,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT ALL ON public.lessons TO service_role;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lessons_read" ON public.lessons FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR (is_published AND public.is_active_employee(auth.uid())
    AND EXISTS (SELECT 1 FROM public.modules m WHERE m.id = module_id AND m.is_published)));
CREATE POLICY "lessons_admin_write" ON public.lessons FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- LESSON PROGRESS
CREATE TABLE public.lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT true,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, lesson_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_progress TO authenticated;
GRANT ALL ON public.lesson_progress TO service_role;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lesson_progress_read" ON public.lesson_progress FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "lesson_progress_write_own" ON public.lesson_progress FOR INSERT TO authenticated
  WITH CHECK (employee_id = auth.uid() AND public.is_active_employee(auth.uid()));
CREATE POLICY "lesson_progress_update_own" ON public.lesson_progress FOR UPDATE TO authenticated
  USING (employee_id = auth.uid() AND public.is_active_employee(auth.uid()))
  WITH CHECK (employee_id = auth.uid());
CREATE POLICY "lesson_progress_admin_all" ON public.lesson_progress FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- TESTS
CREATE TABLE public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL UNIQUE REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Module Test',
  pass_score integer NOT NULL DEFAULT 75,
  randomize_questions boolean NOT NULL DEFAULT true,
  show_correct_answers boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests TO authenticated;
GRANT ALL ON public.tests TO service_role;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tests_read" ON public.tests FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR (is_published AND public.is_active_employee(auth.uid())));
CREATE POLICY "tests_admin_write" ON public.tests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- TEST QUESTIONS (admin-only via Data API; employees receive them through a server function)
CREATE TABLE public.test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question text NOT NULL,
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text NOT NULL,
  option_d text NOT NULL,
  correct_answer char(1) NOT NULL CHECK (correct_answer IN ('A','B','C','D')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_questions TO authenticated;
GRANT ALL ON public.test_questions TO service_role;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "test_questions_admin_all" ON public.test_questions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- TEST ATTEMPTS
CREATE TABLE public.test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL DEFAULT 1,
  score integer NOT NULL DEFAULT 0,
  passed boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_attempts TO authenticated;
GRANT ALL ON public.test_attempts TO service_role;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "test_attempts_read" ON public.test_attempts FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "test_attempts_admin_all" ON public.test_attempts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RETAKE PERMISSIONS
CREATE TABLE public.test_retake_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  allowed_by_admin uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  allowed_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_retake_permissions TO authenticated;
GRANT ALL ON public.test_retake_permissions TO service_role;
ALTER TABLE public.test_retake_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "retake_read" ON public.test_retake_permissions FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "retake_admin_all" ON public.test_retake_permissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- MODULE PROGRESS
CREATE TABLE public.module_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  is_passed boolean NOT NULL DEFAULT false,
  passed_at timestamptz,
  UNIQUE (employee_id, module_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_progress TO authenticated;
GRANT ALL ON public.module_progress TO service_role;
ALTER TABLE public.module_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "module_progress_read" ON public.module_progress FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "module_progress_admin_all" ON public.module_progress FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- COURSE COMPLETION
CREATE TABLE public.course_completion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  final_status text NOT NULL DEFAULT 'in_progress'
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_completion TO authenticated;
GRANT ALL ON public.course_completion TO service_role;
ALTER TABLE public.course_completion ENABLE ROW LEVEL SECURITY;
CREATE POLICY "course_completion_read" ON public.course_completion FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "course_completion_admin_all" ON public.course_completion FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- QUESTIONS
CREATE TABLE public.module_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question text NOT NULL,
  is_resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_questions TO authenticated;
GRANT ALL ON public.module_questions TO service_role;
ALTER TABLE public.module_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "module_questions_read" ON public.module_questions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.is_active_employee(auth.uid()));
CREATE POLICY "module_questions_insert_own" ON public.module_questions FOR INSERT TO authenticated
  WITH CHECK (employee_id = auth.uid() AND (public.is_active_employee(auth.uid()) OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "module_questions_update_own" ON public.module_questions FOR UPDATE TO authenticated
  USING (employee_id = auth.uid()) WITH CHECK (employee_id = auth.uid());
CREATE POLICY "module_questions_admin_all" ON public.module_questions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.question_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.module_questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reply text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.question_replies TO authenticated;
GRANT ALL ON public.question_replies TO service_role;
ALTER TABLE public.question_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "question_replies_read" ON public.question_replies FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.is_active_employee(auth.uid()));
CREATE POLICY "question_replies_insert_own" ON public.question_replies FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (public.is_active_employee(auth.uid()) OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "question_replies_delete_own" ON public.question_replies FOR DELETE TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "question_replies_admin_all" ON public.question_replies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ANNOUNCEMENTS
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "announcements_read" ON public.announcements FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.is_active_employee(auth.uid()));
CREATE POLICY "announcements_admin_write" ON public.announcements FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- STORAGE POLICIES FOR LESSON PDFS
CREATE POLICY "lesson_pdfs_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'lesson-pdfs' AND (public.has_role(auth.uid(), 'admin') OR public.is_active_employee(auth.uid())));
CREATE POLICY "lesson_pdfs_admin_write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'lesson-pdfs' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "lesson_pdfs_admin_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'lesson-pdfs' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "lesson_pdfs_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'lesson-pdfs' AND public.has_role(auth.uid(), 'admin'));

-- SEED CONTENT
INSERT INTO public.course_settings (course_title, description, training_deadline_date, pass_score)
VALUES ('Safety and Precautions', 'Mandatory workplace safety training for all employees.', (current_date + 30), 75);

WITH m AS (
  INSERT INTO public.modules (title, description, order_number, is_published) VALUES
    ('Workplace Safety Basics', 'Core safety rules, hazard awareness and reporting.', 1, true),
    ('Fire Safety', 'Fire prevention, extinguisher use and evacuation.', 2, true),
    ('Personal Protective Equipment', 'Choosing, wearing and maintaining PPE.', 3, true),
    ('Emergency Response & First Aid', 'What to do in an emergency before help arrives.', 4, true)
  RETURNING id, order_number
)
INSERT INTO public.lessons (module_id, title, video_provider, video_url, video_embed_url, notes, order_number, is_published)
SELECT m.id, l.title, l.provider::public.video_provider, l.url, l.embed, l.notes, l.ord, true
FROM m
JOIN (VALUES
  (1, 'Why Safety Matters', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Safety protects you and your colleagues. Learn the three core habits: look, think, then act.', 1),
  (1, 'Spotting Common Hazards', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Slips, trips, falls, blocked exits and poor housekeeping are the most common workplace hazards.', 2),
  (1, 'Reporting Incidents', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Report every incident and near miss the same day, no matter how small.', 3),
  (2, 'How Fires Start', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Fire needs heat, fuel and oxygen. Remove any one of them and the fire stops.', 1),
  (2, 'Using a Fire Extinguisher', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Remember PASS: Pull the pin, Aim at the base, Squeeze the handle, Sweep side to side.', 2),
  (2, 'Evacuation Procedure', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Walk, do not run. Leave belongings. Go to your assembly point and wait for the roll call.', 3),
  (3, 'PPE Types and When to Use Them', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Head, eye, ear, hand, foot and respiratory protection each address a specific hazard.', 1),
  (3, 'Inspecting and Storing PPE', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Inspect PPE before every use. Damaged PPE offers no protection - replace it.', 2),
  (4, 'First Response Priorities', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Check the scene is safe, call for help, then give care within your training.', 1),
  (4, 'Basic First Aid Steps', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Control bleeding with pressure, cool burns with water, and never move a suspected spinal injury.', 2)
) AS l(mod_order, title, provider, url, embed, notes, ord) ON l.mod_order = m.order_number;

INSERT INTO public.tests (module_id, title, pass_score, randomize_questions, show_correct_answers, is_published)
SELECT id, title || ' Test', 75, true, false, true FROM public.modules;

INSERT INTO public.test_questions (test_id, question, option_a, option_b, option_c, option_d, correct_answer)
SELECT t.id, q.question, q.a, q.b, q.c, q.d, q.correct
FROM public.tests t
JOIN public.modules m ON m.id = t.module_id
JOIN (VALUES
  (1, 'What should you do first when you notice a hazard?', 'Ignore it if you are busy', 'Make the area safe and report it', 'Wait for a manager to notice', 'Take a photo for social media', 'B'),
  (1, 'Which of these is a common workplace hazard?', 'A blocked emergency exit', 'A tidy desk', 'A labelled cable', 'A closed cabinet', 'A'),
  (1, 'When should a near miss be reported?', 'Never', 'Only if someone is hurt', 'The same day it happens', 'At the annual review', 'C'),
  (1, 'Who is responsible for workplace safety?', 'Only the safety officer', 'Only managers', 'Everyone', 'Only new employees', 'C'),
  (2, 'What three things does a fire need?', 'Heat, fuel, oxygen', 'Smoke, water, air', 'Heat, water, fuel', 'Fuel, foam, oxygen', 'A'),
  (2, 'What does PASS stand for when using an extinguisher?', 'Push, Aim, Stand, Spray', 'Pull, Aim, Squeeze, Sweep', 'Point, Alert, Stop, Save', 'Press, Alarm, Shout, Stay', 'B'),
  (2, 'Where should you aim a fire extinguisher?', 'At the smoke', 'At the top of the flames', 'At the base of the fire', 'Above the fire', 'C'),
  (2, 'During an evacuation you should:', 'Collect your belongings', 'Use the lift', 'Walk to the assembly point', 'Hide in a safe room', 'C'),
  (3, 'PPE should be inspected:', 'Once a year', 'Before every use', 'Only when it looks old', 'Never', 'B'),
  (3, 'Which PPE protects against loud noise?', 'Safety glasses', 'Ear defenders', 'Gloves', 'Hard hat', 'B'),
  (3, 'Damaged PPE should be:', 'Used carefully', 'Taped up', 'Replaced immediately', 'Shared with others', 'C'),
  (3, 'PPE is:', 'The first line of defence', 'The last line of defence', 'Optional', 'Only for visitors', 'B'),
  (4, 'What is the first step at an emergency scene?', 'Move the casualty', 'Check the scene is safe', 'Start treatment immediately', 'Look for witnesses', 'B'),
  (4, 'How do you treat a minor burn?', 'Apply ice directly', 'Cool with running water', 'Apply butter', 'Cover with a plaster only', 'B'),
  (4, 'To control bleeding you should:', 'Apply firm pressure', 'Wash with soap', 'Elevate only', 'Wait for swelling', 'A'),
  (4, 'You should only give care that is:', 'Requested by anyone', 'Within your training', 'Found online', 'Advised by a colleague', 'B')
) AS q(mod_order, question, a, b, c, d, correct) ON q.mod_order = m.order_number;

INSERT INTO public.announcements (title, message) VALUES
  ('Welcome to Safety Training', 'Please complete the Safety and Precautions course before the training deadline.');
