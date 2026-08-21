import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";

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
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <AuthCard title="Access blocked" description="You can't access the course right now.">
      <div className="flex items-start gap-3 rounded-md border bg-destructive/10 p-4 text-sm">
        <ShieldAlert className="mt-0.5 h-4 w-4 text-destructive" />
        <p className="text-muted-foreground">
          Your account has been blocked by an administrator. Please contact your safety officer or HR
          department if you believe this is a mistake.
        </p>
      </div>
      <Button variant="outline" className="w-full" onClick={signOut}>
        Sign out
      </Button>
    </AuthCard>
  );
}
