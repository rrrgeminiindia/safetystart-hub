import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/admin/modules")({
  head: () => ({
    meta: [
      { title: "Modules — Safety LMS admin" },
      { name: "description", content: "Create and order the safety training modules employees must complete." },
      { property: "og:title", content: "Modules — Safety LMS admin" },
      { property: "og:description", content: "Create and order safety training modules." },
    ],
  }),
  component: AdminModules,
});

async function loadModules() {
  const { data } = await supabase
    .from("modules")
    .select("id, title, description, order_number, is_published")
    .order("order_number");
  return data ?? [];
}

function AdminModules() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-modules"], queryFn: loadModules });
  const [form, setForm] = useState({ title: "", description: "", order_number: "" });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-modules"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const create = useMutation({
    mutationFn: async () => {
      const title = form.title.trim();
      if (title.length < 3) throw new Error("Module title is too short.");
      const { error } = await supabase.from("modules").insert({
        title: title.slice(0, 200),
        description: form.description.trim().slice(0, 1000),
        order_number: Number(form.order_number) || (data?.length ?? 0) + 1,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setForm({ title: "", description: "", order_number: "" });
      toast.success("Module created.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: { is_published?: boolean; title?: string; description?: string; order_number?: number } }) => {
      const { error } = await supabase.from("modules").update(patch).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("modules").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Module deleted.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Modules" description="Modules group lessons and each has one test.">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Existing modules</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">#</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{m.order_number}</TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">{m.title}</p>
                      {m.description ? (
                        <p className="text-xs text-muted-foreground">{m.description}</p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {m.is_published ? (
                        <Badge className="border-success/30 bg-success/15 text-success">Live</Badge>
                      ) : (
                        <Badge variant="outline">Draft</Badge>
                      )}
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => update.mutate({ id: m.id, patch: { is_published: !m.is_published } })}
                      >
                        {m.is_published ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (window.confirm(`Delete "${m.title}" and all its lessons and test?`)) {
                            remove.mutate(m.id);
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add module</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="order">Order number</Label>
              <Input
                id="order"
                type="number"
                min={1}
                value={form.order_number}
                onChange={(e) => setForm((f) => ({ ...f, order_number: e.target.value }))}
              />
            </div>
            <Button className="w-full" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Saving…" : "Create module"}
            </Button>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">New modules start as drafts</p>
                <p className="text-xs text-muted-foreground">Publish when the lessons and test are ready.</p>
              </div>
              <Switch checked disabled aria-label="Drafts by default" />
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
