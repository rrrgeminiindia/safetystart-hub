import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/AuthCard";
import { AccountStatusNotice } from "@/components/AccountStatusNotice";

export const Route = createFileRoute("/access-denied")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Access blocked — Safety LMS" },
      { name: "description", content: "This Safety LMS account has been blocked by an administrator." },
      { property: "og:title", content: "Access blocked — Safety LMS" },
      { property: "og:description", content: "This account has been blocked by an administrator." },
    ],
  }),
  component: AccessDeniedPage,
});

function AccessDeniedPage() {
  return (
    <AuthCard title="Access blocked" description="You can't access the course right now.">
      <AccountStatusNotice status="blocked" />
    </AuthCard>
  );
}
