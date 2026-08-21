import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/lms";
import {
  addAllowlistEmails,
  listAllowlist,
  promoteAllowlistedUser,
  removeAllowlistEmail,
} from "@/lib/admin-allowlist.functions";

export const Route = createFileRoute("/_authenticated/admin/allowlist")({
  head: () => ({
    meta: [
      { title: "Admin allowlist — Safety LMS admin" },
      {
        name: "description",
        content: "Manage which email addresses are promoted to administrator after email verification.",
      },
      { property: "og:title", content: "Admin allowlist — Safety LMS admin" },
      { property: "og:description", content: "Manage administrator email addresses for the Safety LMS." },
    ],
  }),
  component: AdminAllowlist,
});

const stateLabel: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  promoted: { label: "Admin", variant: "default" },
  signed_up: { label: "Signed up — not promoted", variant: "secondary" },
  not_signed_up: { label: "Not signed up yet", variant: "outline" },
  unverified: { label: "Pending verification", variant: "secondary" },
};

function parseEmails(raw: string) {
  return raw
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function AdminAllowlist() {
  const queryClient = useQueryClient();
  const [raw, setRaw] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-allowlist"],
    queryFn: () => listAllowlist(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-allowlist"] });
    queryClient.invalidateQueries({ queryKey: ["me"] });
  };

  const addMutation = useMutation({
    mutationFn: (emails: string[]) => addAllowlistEmails({ data: { emails } }),
    onSuccess: (result) => {
      setRaw("");
      invalidate();
      toast.success(
        `${result.added} email${result.added === 1 ? "" : "s"} added` +
          (result.promoted > 0 ? `, ${result.promoted} account${result.promoted === 1 ? "" : "s"} promoted` : "") +
          (result.skipped > 0 ? `, ${result.skipped} already listed` : ""),
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeMutation = useMutation({
    mutationFn: (email: string) => removeAllowlistEmail({ data: { email } }),
    onSuccess: () => {
      invalidate();
      toast.success("Removed from allowlist");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const promoteMutation = useMutation({
    mutationFn: (email: string) => promoteAllowlistedUser({ data: { email } }),
    onSuccess: () => {
      invalidate();
      toast.success("Account promoted to administrator");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const emails = parseEmails(raw);
    if (emails.length === 0) {
      toast.error("Enter at least one email address");
      return;
    }
    addMutation.mutate(emails);
  }

  const rows = data ?? [];

  return (
    <AppShell title="Admin allowlist" description="Accounts with these emails become administrators after they verify their email.">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add admin emails</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="emails">Email addresses</Label>
                <Textarea
                  id="emails"
                  value={raw}
                  onChange={(event) => setRaw(event.target.value)}
                  placeholder={"safety.lead@company.com\nhr.admin@company.com"}
                  rows={5}
                />
                <p className="text-xs text-muted-foreground">
                  Separate multiple addresses with commas or new lines.
                </p>
              </div>
              <Button type="submit" className="w-full" disabled={addMutation.isPending}>
                {addMutation.isPending ? "Adding…" : "Add to allowlist"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Allowlisted emails</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No admin emails yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Email</th>
                      <th className="py-2 pr-4 font-medium">Added</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const meta = stateLabel[row.accountState] ?? stateLabel["not_signed_up"]!;
                      return (
                        <tr key={row.email} className="border-b last:border-0">
                          <td className="py-3 pr-4 font-medium">{row.email}</td>
                          <td className="py-3 pr-4 text-muted-foreground">{formatDateTime(row.createdAt)}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={meta.variant}>{meta.label}</Badge>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex justify-end gap-2">
                              {row.accountState === "signed_up" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={promoteMutation.isPending}
                                  onClick={() => promoteMutation.mutate(row.email)}
                                >
                                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                                  Promote now
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={removeMutation.isPending}
                                onClick={() => removeMutation.mutate(row.email)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span className="sr-only">Remove {row.email}</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              Removing an email here does not remove admin access from an already promoted account.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
