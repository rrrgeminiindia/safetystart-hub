import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQueryOptions } from "@/lib/auth";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";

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
  const { data: me, refetch, isFetching } = useQuery(meQueryOptions);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function check() {
    const result = await refetch();
    const status = result.data?.status;
    if (status === "active" || result.data?.isAdmin) navigate({ to: "/employee/dashboard" });
    if (status === "blocked") navigate({ to: "/access-denied" });
  }

  async function signOut() {
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <AuthCard title="Waiting for approval" description="Your account isn't active yet.">
      <div className="flex items-start gap-3 rounded-md border bg-warning/10 p-4 text-sm">
        <Clock className="mt-0.5 h-4 w-4 text-warning" />
        <p className="text-muted-foreground">
          Hi {me?.fullName || me?.email}. An administrator needs to activate your account before you can start
          the Safety and Precautions course. You'll get access as soon as that happens.
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={check} disabled={isFetching} className="flex-1">
          {isFetching ? "Checking…" : "Check again"}
        </Button>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Setting this workspace up?{" "}
        <Link to="/claim-admin" className="font-medium text-primary underline-offset-4 hover:underline">
          Claim admin access
        </Link>
      </p>
    </AuthCard>
  );
}
