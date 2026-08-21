import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, MailQuestion, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { homePathFor, meQueryOptions } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type PageStatus = "pending" | "blocked";

const COPY: Record<
  PageStatus,
  {
    badge: string;
    tone: string;
    icon: typeof Clock;
    summary: (who: string) => string;
    steps: string[];
    action: string;
  }
> = {
  pending: {
    badge: "Pending approval",
    tone: "border-warning/40 bg-warning/10 text-warning",
    icon: Clock,
    summary: (who) =>
      `${who}, your account was created successfully but it is still waiting for an administrator to activate it. The Safety and Precautions course stays locked until then.`,
    steps: [
      "Confirm the verification email we sent you, if you haven't already.",
      "An administrator reviews new sign-ups and switches your account to active.",
      "Use “Check again” below — as soon as you're activated you'll go straight to your dashboard.",
    ],
    action: "Nothing else is required from you right now.",
  },
  blocked: {
    badge: "Access blocked",
    tone: "border-destructive/40 bg-destructive/10 text-destructive",
    icon: ShieldAlert,
    summary: (who) =>
      `${who}, an administrator has blocked this account, so course content, tests and certificates are unavailable.`,
    steps: [
      "Contact your safety officer or HR administrator and ask them to restore your access.",
      "Mention the email address shown above so they can find the right account.",
      "Once access is restored, use “Check again” to return to your dashboard.",
    ],
    action: "This is an administrator decision — it can only be reversed by an admin.",
  },
};

export function AccountStatusNotice({ status }: { status: PageStatus }) {
  const { data: me, refetch, isFetching } = useQuery(meQueryOptions);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const copy = COPY[status];
  const Icon = copy.icon;
  const who = me?.fullName ? `Hi ${me.fullName}` : "Hi";

  async function check() {
    const result = await refetch();
    const next = homePathFor(result.data ?? null);
    const current = status === "pending" ? "/waiting-approval" : "/access-denied";
    if (next !== current) navigate({ to: next, replace: true });
  }

  async function signOut() {
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={copy.tone}>
          <Icon className="mr-1 h-3 w-3" />
          {copy.badge}
        </Badge>
        {me?.email ? (
          <span className="text-xs text-muted-foreground">Signed in as {me.email}</span>
        ) : null}
      </div>

      <div className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
        {copy.summary(who)}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">What happens next</p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
          {copy.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground">{copy.action}</p>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
        <MailQuestion className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Need help? Contact your safety officer or HR administrator — they manage account approvals and
          access for this workspace.
        </span>
      </div>

      <div className="flex gap-2">
        <Button onClick={check} disabled={isFetching} className="flex-1">
          {isFetching ? "Checking…" : "Check again"}
        </Button>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
