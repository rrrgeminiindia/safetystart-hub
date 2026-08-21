import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { adminBootstrapState, claimFirstAdmin } from "@/lib/admin-allowlist.functions";

export const Route = createFileRoute("/_authenticated/claim-admin")({
  head: () => ({
    meta: [
      { title: "Claim admin access — Safety LMS" },
      { name: "description", content: "Set up the first administrator account for the Safety LMS." },
      { property: "og:title", content: "Claim admin access — Safety LMS" },
      { property: "og:description", content: "Set up the first administrator account." },
    ],
  }),
  component: ClaimAdminPage,
});

function ClaimAdminPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-bootstrap"],
    queryFn: () => adminBootstrapState(),
  });

  const claim = useMutation({
    mutationFn: () => claimFirstAdmin(),
    onSuccess: async () => {
      queryClient.clear();
      toast.success("You're now an administrator");
      navigate({ to: "/admin/allowlist" });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (isLoading) {
    return (
      <AuthCard title="Admin setup" description="Checking your workspace…">
        <p className="text-sm text-muted-foreground">One moment…</p>
      </AuthCard>
    );
  }

  if (data?.hasAdmin) {
    return (
      <AuthCard title="Admin already set up" description="This workspace has an administrator.">
        <p className="text-sm text-muted-foreground">
          Ask your administrator to add {data.email || "your email"} to the admin allowlist.
        </p>
        <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/waiting-approval" })}>
          Back
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Claim admin access" description="No administrator exists yet for this workspace.">
      <div className="flex items-start gap-3 rounded-md border bg-primary/5 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 text-primary" />
        <p className="text-muted-foreground">
          Claiming access adds <span className="font-medium text-foreground">{data?.email}</span> to the admin
          allowlist and makes this account the first administrator. This option disappears once an admin exists.
        </p>
      </div>
      <Button className="w-full" disabled={claim.isPending} onClick={() => claim.mutate()}>
        {claim.isPending ? "Claiming…" : "Claim admin access"}
      </Button>
    </AuthCard>
  );
}
