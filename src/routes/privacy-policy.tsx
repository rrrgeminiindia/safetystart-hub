import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Safety LMS" },
      {
        name: "description",
        content: "How Safety LMS collects and uses employee training data such as progress and test results.",
      },
      { property: "og:title", content: "Privacy Policy — Safety LMS" },
      { property: "og:description", content: "How we handle employee training data in Safety LMS." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy Policy</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Safety LMS is an internal training platform. We store only the information needed to deliver and
          record mandatory safety training.
        </p>
        <h2 className="text-base font-medium text-foreground">What we store</h2>
        <p>
          Your name, work email, department, account status, lesson completion records, test attempts and
          scores, questions you submit, and the date of your last activity.
        </p>
        <h2 className="text-base font-medium text-foreground">Who can see it</h2>
        <p>
          You can see your own records. Administrators and safety officers can see training progress and test
          results for reporting and compliance purposes.
        </p>
        <h2 className="text-base font-medium text-foreground">Retention</h2>
        <p>
          Training records are retained for as long as required by your organisation's compliance policy. If
          your account is deleted, associated training records are removed with it.
        </p>
      </div>
      <Link to="/" className="mt-8 inline-block text-sm font-medium text-primary hover:underline">
        Back to home
      </Link>
    </div>
  );
}
