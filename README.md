# Safety Hub

Lovable Build Prompt — Employee Safety LMS

Paste everything below into Lovable. If the first generation is too large, build it in the phases suggested at the end.

Build a simple internal Employee Safety LMS web app using React, TypeScript, Tailwind CSS, shadcn/ui, React Router, and Supabase (Auth, Postgres, Storage). Connect Supabase via the native Lovable integration before generating tables.

Scope The platform has only one course: "Safety and Precautions." Do not create a multi-course catalog, payment system, or separate enrollment table. If an employee's account status is "active," they automatically get access to the Safety and Precautions course — access is derived from account status, not a separate enrollment record.

Roles Two roles: admin and employee.

Signup & approval flow

Anyone can sign up via Supabase Auth.

On signup, create a row in a profiles table with role = employee and status = pending.

Pending users are redirected to a "Waiting for Approval" page and cannot see course content.

Admin can approve, block, or unblock any employee. Approving sets status = active; blocking sets status = blocked.

Active users can access the course automatically. Blocked users are denied all LMS content.

Admin features

Dashboard with counts: Pending Employees, Active Employees, Completed, Not Completed, Overdue, Failed Attempts, Recent Questions — plus quick-action links to every admin page.

Approve Employees page: table of Name, Email, Signup Date, Status with Approve / Block / Unblock / Reject actions.

Manage Modules: add, edit, delete, reorder, publish/unpublish modules (title, description, order, published flag). Admin can rename a module at any time.

Manage Lessons: add/edit/delete lessons per module — lesson name, video provider, video URL, embed URL, notes, PDF upload (Supabase Storage), order, published flag.

Flexible video system: a video_provider field (YouTube, Vimeo, Direct MP4, Custom Embed, Other), video_url, and video_embed_url. The video player component must branch on provider — iframe embed for YouTube/Vimeo/Custom Embed, an HTML5 <video> tag for Direct MP4, and a safe fallback link for Other. Never hardcode YouTube-only playback.

Manage Tests: one test per module, MCQ questions with options A–D and a correct answer, add/edit/delete questions, toggle "randomize questions per attempt," toggle "show correct answers after test" (default OFF per pass rules below).

Test rules: pass score is 75% or higher. Do not reveal correct answers after submission. Randomize question order every attempt.

Retake rule: immediate retake allowed after a failed attempt, up to 3 total failed attempts. After the 3rd failure, the employee is locked out of retaking until an admin explicitly grants one more retake permission (a test_retake_permissions row).

Training deadline: a single course-level deadline date admin can set/edit.

Progress Tracking page: table of every employee's lesson completion, module pass/fail status, test scores and attempt history, overall completion %, last active date, and overdue flag (past deadline and not completed). Include a detail view per employee.

Reports Export: generate and download three CSVs —

Employee Progress CSV: name, email, status, progress %, current module, last active, completion status.

Test Scores CSV: name, email, module, attempt number, score, pass/fail, attempted date.

Completion Report CSV: name, email, completed (yes/no), completion date, overdue (yes/no), final status.

Questions moderation: view/reply/delete module questions and replies, mark a question resolved.

Announcements: post short messages shown on the employee dashboard.

Employee features

Signup/login, forgot password and reset password via Supabase Auth email flow.

Waiting-approval page while pending.

Dashboard: course progress %, current module, a "Continue Course" button, announcements feed.

Lesson page: video player, notes, PDF download link, "Mark as Complete" button, "Next Lesson" navigation, "Ask Question" link.

Module test page: shows passing score (75%), MCQ questions in randomized order, submit button, and after submission shows only score + pass/fail (never correct answers). If the employee has 3 failed attempts and no granted retake permission, show a "waiting on admin approval" state instead of a retake button.

My Progress page: own completion percentage, per-module pass/fail, own test attempt history.

Questions page per module: ask a question, view/post replies, see resolved status. Any active employee or admin can reply.

Routes to build Public: /login, /signup, /waiting-approval, /forgot-password, /reset-password, /privacy-policy, /terms. Employee: /employee/dashboard, /employee/lesson/:lessonId, /employee/test/:moduleId, /employee/progress, /employee/questions/:moduleId. Admin: /admin/dashboard, /admin/employees, /admin/modules, /admin/lessons, /admin/tests, /admin/progress, /admin/reports, /admin/questions, /admin/announcements. Use React Router with protected route wrappers that check role and status (redirect pending → waiting-approval, blocked → access-denied, employee → can't view /admin/*).

Supabase schema (create tables + RLS policies)

profiles: id, full_name, email, role, status, last_active_at, failed_login_attempts, locked_until, created_at.

course_settings: id, course_title, description, training_deadline_date, pass_score.

modules: id, title, description, order_number, is_published, created_at.

lessons: id, module_id, title, video_provider, video_url, video_embed_url, notes, pdf_url, order_number, is_published.

lesson_progress: id, employee_id, lesson_id, completed, completed_at.

tests: id, module_id, title, pass_score, randomize_questions, show_correct_answers, is_published.

test_questions: id, test_id, question, option_a, option_b, option_c, option_d, correct_answer.

test_attempts: id, employee_id, test_id, attempt_number, score, passed, attempted_at.

test_retake_permissions: id, employee_id, test_id, allowed_by_admin, allowed_at, used_at.

module_progress: id, employee_id, module_id, is_passed, passed_at.

course_completion: id, employee_id, completed, completed_at, final_status.

module_questions: id, module_id, employee_id, question, is_resolved, created_at.

question_replies: id, question_id, user_id, reply, created_at.

announcements: id, title, message, created_at.

No enrollments table — access is derived purely from profiles.status = 'active'.

RLS / permission rules

Admin: full read/write on all tables.

Employee: can read published modules/lessons/tests only while status = active; can read/write only their own rows in lesson_progress, test_attempts, module_progress, course_completion; can read/write their own module_questions/question_replies and read others' for the same module; cannot see other employees' progress.

Pending/blocked users: no access to course content tables.

After repeated failed logins, set locked_until server-side (not just frontend) — e.g. lock for 3 hours after threshold is hit.

Design Keep the UI clean, minimal, and easy for non-technical employees — clear buttons, simple progress bars, no clutter. Fully responsive for mobile and desktop.

Suggested build order (if generating in phases)

Auth (signup/login/forgot/reset) + profiles table + role/status logic.

Waiting-approval page + admin employee approval page.

Admin: modules & lessons management + flexible video player component.

Employee: dashboard, lesson page, mark-complete flow.

Module test flow with 75% pass rule + randomization + retake rule.

Admin progress tracking page + CSV export.

Questions/replies + announcements.

Privacy Policy / Terms pages + final RLS pass + polish.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d9a9f2a1-4103-4d9a-8e19-f5185619a483).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
