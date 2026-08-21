import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthCard } from "@/components/AuthCard";
import { AccountStatusNotice } from "@/components/AccountStatusNotice";

export const Route = createFileRoute("/waiting-approval")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Awaiting approval — Safety LMS" },
      { name: "description", content: "Your Safety LMS account is awaiting administrator approval." },
      { property: "og:title", content: "Awaiting approval — Safety LMS" },
      { property: "og:description", content: "Your account is awaiting administrator approval." },
    ],
  }),
  component: WaitingApprovalPage,
});

function WaitingApprovalPage() {
  return (
    <AuthCard
      title="Waiting for approval"
      description="Your account is created but not active yet."
      footer={
        <>
          Setting this workspace up?{" "}
          <Link to="/claim-admin" className="font-medium text-primary underline-offset-4 hover:underline">
            Claim admin access
          </Link>
        </>
      }
    >
      <AccountStatusNotice status="pending" />
    </AuthCard>
  );
}
