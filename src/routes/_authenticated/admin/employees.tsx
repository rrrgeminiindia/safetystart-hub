import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { deleteEmployee } from "@/lib/lms.functions";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STATUS_LABEL, formatDateTime, statusBadgeClass, type AccountStatus } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/employees")({
  head: () => ({
    meta: [
      { title: "Employees — Safety LMS admin" },
      { name: "description", content: "Approve, block and remove employee accounts for safety training." },
      { property: "og:title", content: "Employees — Safety LMS admin" },
      { property: "og:description", content: "Approve, block and remove employee accounts." },
    ],
  }),
  component: AdminEmployees,
});

async function loadEmployees() {
  const [{ data: profiles }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, status, created_at, last_active_at")
      .order("created_at", { ascending: false }),
    supabase.from("user_roles").select("user_id, role"),
  ]);
  const adminIds = new Set((roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id));
  return (profiles ?? []).map((p) => ({ ...p, isAdmin: adminIds.has(p.id) }));
}

function AdminEmployees() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const { data } = useQuery({ queryKey: ["admin-employees"], queryFn: loadEmployees });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AccountStatus }) => {
      const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Account updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-employees"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (employeeId: string) => deleteEmployee({ data: { employeeId } }),
    onSuccess: async () => {
      toast.success("Employee removed.");
      await queryClient.invalidateQueries({ queryKey: ["admin-employees"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = (data ?? []).filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.full_name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
  });

  return (
    <AppShell title="Employees" description="Approve new signups and manage account access.">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">All accounts</CardTitle>
        </CardHeader>
        <CardContent>
          <Input
            placeholder="Search name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-4 max-w-sm"
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.full_name || "—"}
                    {p.isAdmin ? (
                      <Badge variant="outline" className="ml-2">
                        Admin
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.email}</TableCell>
                  <TableCell>
                    <Badge className={statusBadgeClass(p.status as AccountStatus)}>
                      {STATUS_LABEL[p.status as AccountStatus]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(p.last_active_at)}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {p.status !== "active" ? (
                      <Button
                        size="sm"
                        onClick={() => setStatus.mutate({ id: p.id, status: "active" })}
                        disabled={setStatus.isPending}
                      >
                        Activate
                      </Button>
                    ) : null}
                    {p.status !== "blocked" && !p.isAdmin ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setStatus.mutate({ id: p.id, status: "blocked" })}
                        disabled={setStatus.isPending}
                      >
                        Block
                      </Button>
                    ) : null}
                    {!p.isAdmin ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (window.confirm(`Remove ${p.email}? This deletes their training records.`)) {
                            remove.mutate(p.id);
                          }
                        }}
                        disabled={remove.isPending}
                      >
                        Delete
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No accounts found.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}
