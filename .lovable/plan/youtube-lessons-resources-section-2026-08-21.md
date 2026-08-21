# YouTube lessons + Resources section

First, a security note: the key you pasted in chat looks like a backend access token. Please rotate/revoke it — this project already has managed auth and database built in, so no external key is needed and none will be stored.

## What changes

### 1. YouTube-only video hosting
- The lesson form drops the provider picker and the two separate URL fields. Admins paste any YouTube link (`watch?v=`, `youtu.be/`, `shorts/`, or an embed URL).
- The link is normalised to a proper embed URL when saved, so the player always works.
- Invalid links are rejected with a clear message before saving.
- The player simply renders the YouTube embed; existing non-YouTube lessons still play through the current fallback so nothing breaks.
- Auth stays as it is today (email/password + approval flow) on the built-in backend.

### 2. "Resources" section below the video
- New section on the employee lesson page, headed **Resources**, listing every file the admin attached, with file name, size and a download button. Empty state: "No resources for this lesson yet."
- Admins get a Resources manager per lesson: upload multiple files, see the list, delete a file. Files are private; downloads use short-lived signed links so only signed-in, active employees and admins can open them.
- Allowed types: PDF, Word, Excel, PowerPoint, images, plain text; max 20 MB per file.
- The existing single-PDF attachment keeps working and is shown inside the Resources list.

## Technical notes

- Migration: new table `public.lesson_resources` (`id`, `lesson_id` FK, `title`, `file_path`, `mime_type`, `size_bytes`, `uploaded_by`, `created_at`) with GRANTs, RLS enabled: admins full access; employees SELECT when the parent lesson/module is published and the employee is active.
- Storage: reuse the private `lesson-pdfs` bucket (paths `lessonId/...`), extend its object policies to the new file types; downloads via `createSignedUrl`.
- `src/lib/lms.ts`: add a `toYouTubeEmbed(url)` helper plus resource type/size constants.
- `src/components/VideoPlayer.tsx`: YouTube-first path, keep existing fallbacks.
- `src/components/LessonResources.tsx`: shared read-only list with signed-URL download.
- `src/routes/_authenticated/employee/lesson.$lessonId.tsx`: render Resources under the video/notes.
- `src/routes/_authenticated/admin/lessons.tsx`: YouTube URL field only, plus per-lesson resource upload/delete UI.
