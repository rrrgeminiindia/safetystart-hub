# Admin Allowlist Management

Add a screen where admin emails are entered so those accounts become admins after email verification. Right now the allowlist is empty and no admin account exists, so the plan also covers a one-time bootstrap for the very first admin.

## What you'll get

1. **Bootstrap step (first admin only)**
   On a new page, if the system has zero admins, any signed-in and email-verified user sees a "Claim admin access" card. Confirming it adds their own email to the allowlist and promotes their account to admin immediately. Once an admin exists, this card disappears forever.

2. **Admin allowlist screen** (`/admin/allowlist`, in the admin nav)
   - Table of allowlisted emails with the date added and whether a matching account exists yet (not signed up / pending verification / promoted).
   - Add one or more emails (comma or newline separated), with validation and duplicate handling.
   - Remove an email from the list (removing does not demote an already-promoted admin; that stays a separate action on the Employees screen).
   - If an allowlisted user already signed up and verified their email before being added, an "Promote now" action grants admin without needing them to re-verify.

3. Existing behaviour stays: the database trigger keeps promoting allowlisted users automatically when they verify their email.

## Technical notes

- Migration: add write policies on `public.admin_allowlist` (INSERT/DELETE for `has_role(auth.uid(),'admin')`) plus the matching GRANTs; keep the existing admin-read policy.
- Server functions in a new `src/lib/admin-allowlist.functions.ts`, all under `requireSupabaseAuth`:
  - `listAllowlist` — allowlist rows joined with profile/role status (admin only).
  - `addAllowlistEmails` / `removeAllowlistEmail` — admin only, lowercase-normalised.
  - `promoteAllowlistedUser` — admin only; inserts `user_roles` row and sets `profiles.status = 'active'`.
  - `claimFirstAdmin` — succeeds only when `user_roles` contains no admin row and the caller's email is verified (checked from the auth claims server-side); inserts the caller's email into the allowlist, grants the admin role, activates the profile. Uses the service-role client inside the handler after those checks.
- New route `src/routes/_authenticated/admin/allowlist.tsx` for the allowlist table, and the bootstrap card rendered on a route reachable without the admin gate (`src/routes/_authenticated/claim-admin.tsx`) so the first admin can reach it; link to it from the waiting-approval page.
- No client-side role checks are trusted; every mutation re-verifies the caller server-side.
