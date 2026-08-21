import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/announcements")({
  head: () => ({
    meta: [
      { title: "Announcements — Safety LMS admin" },
      { name: "description", content: "Post safety announcements and reminders for all employees." },
      { property: "og:title", content: "Announcements — Safety LMS admin" },
      { property: "og:description", content: "Post safety announcements and reminders." },
    ],
  }),
  component: AdminAnnouncements,
});

async function loadAnnouncements() {
  const { data } = await supabase
    .from("announcements")
    .select("id, title, message, created_at")
    .order("created_at", { ascending: false });
  return data ?? [];
}

function AdminAnnouncements() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-announcements"], queryFn: loadAnnouncements });
  const [form, setForm] = useState({ title: "", message: "" });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });

  const create = useMutation({
    mutationFn: async () => {
      if (form.title.trim().length < 3) throw new Error("Title is too short.");
      if (form.message.trim().length < 5) throw new Error("Message is too short.");
      const { error } = await supabase.from("announcements").insert({
        title: form.title.trim().slice(0, 200),
        message: form.message.trim().slice(0, 2000),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setForm({ title: "", message: "" });
      toast.success("Announcement posted.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Announcements" description="Shown on every employee dashboard.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="grid gap-4">
          {(data ?? []).map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start gap-3">
                  <CardTitle className="flex-1 text-base">{a.title}</CardTitle>
                  <Button size="sm" variant="ghost" onClick={() => remove.mutate(a.id)}>
                    Delete
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-muted-foreground">{a.message}</p>
              </CardContent>
            </Card>
          ))}
          {(data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No announcements yet.</p>
          ) : null}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">New announcement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="annTitle">Title</Label>
              <Input
                id="annTitle"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="annMessage">Message</Label>
              <Textarea
                id="annMessage"
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              />
            </div>
            <Button className="w-full" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Posting…" : "Post announcement"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
