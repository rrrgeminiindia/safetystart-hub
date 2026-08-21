import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — Safety LMS" },
      {
        name: "description",
        content: "Terms for using the internal Safety LMS employee training platform.",
      },
      { property: "og:title", content: "Terms of Use — Safety LMS" },
      { property: "og:description", content: "Terms for using the internal Safety LMS platform." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Terms of Use</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Access to Safety LMS is provided for internal employee training only. Accounts are issued to
          individuals and must not be shared.
        </p>
        <h2 className="text-base font-medium text-foreground">Honest completion</h2>
        <p>
          Lessons and tests must be completed by the account holder. Test content may not be copied,
          recorded or distributed. Each module test allows up to three attempts; a passing score is 75%.
        </p>
        <h2 className="text-base font-medium text-foreground">Account actions</h2>
        <p>
          Administrators may activate, block or remove accounts, grant extra test attempts, and reset
          progress where required for compliance.
        </p>
      </div>
      <Link to="/" className="mt-8 inline-block text-sm font-medium text-primary hover:underline">
        Back to home
      </Link>
    </div>
  );
}
