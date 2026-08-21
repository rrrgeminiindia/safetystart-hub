# Clearer Account Status Screens

Today both status screens show one fixed paragraph and a Sign out button. They don't say when the account was created, what the account's exact state is, or what the person should do next — and `/access-denied` shows "Access blocked" even to someone whose account is merely pending.

## What you'll get

A shared status screen used by both pages, showing:

- **Status badge and headline** matching the real account state read live from the account record: Pending approval, Access blocked, or Active.
- **What's happening**, in one plain sentence, with the person's name and email so they know which account they're signed into.
- **What happens next** as a short numbered list, tailored per state:
  - Pending: an administrator reviews and activates the account; nothing is required from the employee; the page can be re-checked with the existing "Check again" button. Also notes to confirm the verification email if it hasn't been confirmed.
  - Blocked: access was removed by an administrator; contact the safety officer or HR to have it restored; re-checking is available in case access is restored.
- **Who to contact** — a clear line pointing to the safety officer / HR admin.
- Actions: "Check again" (refreshes status and routes onward when it changes) and "Sign out" on both pages.

Cross-routing so the message always matches reality:

- Someone landing on `/access-denied` while actually pending is redirected to `/waiting-approval`, and vice versa.
- Anyone whose account has become active (or who is an admin) is sent to their dashboard from either page.

## Technical notes

- New `src/components/AccountStatusNotice.tsx` holding the shared status body (badge, explanation, next-steps list, contact line, action buttons), driven by a `status: "pending" | "blocked"` prop plus the `Me` object from `meQueryOptions`.
- `src/routes/waiting-approval.tsx` and `src/routes/access-denied.tsx` keep their own routes, `head()` metadata, and `AuthCard` wrapper; both render the shared notice and share one `check()` handler that refetches `me` and redirects using `homePathFor` from `src/lib/auth.ts` when the status no longer matches the page.
- The existing "Claim admin access" link on the waiting-approval page stays.
- Uses existing badge/card/button components and semantic tokens (`warning`, `destructive`, `success`); no schema, policy, or server-function changes.
