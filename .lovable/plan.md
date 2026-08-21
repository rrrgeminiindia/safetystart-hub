# Employee Safety LMS

An internal training site with one mandatory course, "Safety and Precautions". Employees sign up, wait for admin approval, work through modules and lessons, and take a 75%-pass test per module. Admin approves people, manages content, tracks progress, and exports CSV reports.

One note on stack: this project runs on TanStack Start with file-based routing (TanStack Router), not React Router. Everything in the brief is buildable as-is; only the router library differs. The backend uses Lovable Cloud (database, auth, storage, server functions).

## Decisions from your answers

- First admin: granted by verified email address via a database trigger. **Please reply with the admin email address** so it goes into the migration.
- Signup requires clicking an email confirmation link before sign-in.
- The course ships seeded with sample modules, lessons and MCQ questions you can edit or delete.

## Pages

Public: `/login`, `/signup`, `/waiting-approval`, `/access-denied`, `/forgot-password`, `/reset-password`, `/privacy-policy`, `/terms`

Employee: `/employee/dashboard`, `/employee/lesson/$lessonId`, `/employee/test/$moduleId`, `/employee/progress`, `/employee/questions/$moduleId`

Admin: `/admin/dashboard`, `/admin/employees`, `/admin/modules`, `/admin/lessons`, `/admin/tests`, `/admin/progress`, `/admin/reports`, `/admin/questions`, `/admin/announcements`

`/` becomes a small landing page that routes signed-in users to their dashboard by role.

## Rules baked in

- Access is derived from `profiles.status`: `pending` → waiting-approval page, `blocked` → access-denied, `active` → full course. No enrollment table.
- Test pass score 75%. Question order randomized every attempt. Correct answers never revealed.
- Retakes immediate after a failure, up to 3 failed attempts. After the 3rd, the employee sees a "waiting on admin approval" state until admin grants a retake permission row.
- One course-level training deadline; anyone past it and not complete is flagged overdue.
- Login lockout enforced server-side: after 5 failed attempts, `locked_until` is set 3 hours out.
- Lesson video player branches on provider: iframe for YouTube/Vimeo/Custom Embed, HTML5 `<video>` for direct MP4, safe external link for Other.

## Build order

1. Cloud enable, full schema + RLS + seed content migration, admin-email trigger.
2. Auth pages (signup, login, forgot/reset password), profile creation trigger, waiting-approval and access-denied pages, role/status route gates.
3. Admin employees approval page + admin dashboard counts and quick actions.
4. Admin modules & lessons management, PDF upload to storage, video player component.
5. Employee dashboard, lesson page, mark-complete flow, announcements feed.
6. Tests: admin question management, employee test flow, scoring, attempts, retake permissions.
7. Admin progress tracking (+ per-employee detail) and the three CSV exports.
8. Questions and replies, announcements admin, privacy/terms pages, responsive polish, security pass.

## Technical notes

Tables as specified: `profiles`, `course_settings`, `modules`, `lessons`, `lesson_progress`, `tests`, `test_questions`, `test_attempts`, `test_retake_permissions`, `module_progress`, `course_completion`, `module_questions`, `question_replies`, `announcements`.

- Roles live in a separate `user_roles` table with an `app_role` enum and a `has_role()` security-definer function; `profiles` keeps status only. Storing the role on `profiles` invites privilege escalation, so the brief's `profiles.role` becomes this table.
- Every table gets explicit Data API grants, RLS enabled, and policies: admin full access via `has_role`; employees read published content only while `status = 'active'`; employees read/write only their own progress, attempts and completion rows; question replies readable within the same module.
- `test_questions.correct_answer` is never selectable by employees — grading happens in a server function that reads answers with elevated access and returns only score and pass/fail.
- Failed-login tracking and lockout, retake grants, and approvals run through authenticated server functions that verify the admin role server-side.
- Progress percentages and overdue flags are computed in SQL views/server functions so admin lists stay fast; CSV files are generated client-side from those server function results.
- Lesson PDFs go to a private storage bucket with signed download URLs.
- Each route defines its own `head()` metadata; admin and employee routes are marked noindex.
