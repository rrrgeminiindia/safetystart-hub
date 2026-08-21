import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VIDEO_PROVIDERS, type VideoProvider } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/lessons")({
  head: () => ({
    meta: [
      { title: "Lessons — Safety LMS admin" },
      {
        name: "description",
        content: "Add safety lessons with videos from YouTube, Vimeo, MP4 or a custom embed, plus notes and PDFs.",
      },
      { property: "og:title", content: "Lessons — Safety LMS admin" },
      { property: "og:description", content: "Add lessons with flexible video sources, notes and PDFs." },
    ],
  }),
  component: AdminLessons,
});

async function loadData() {
  const [{ data: modules }, { data: lessons }] = await Promise.all([
    supabase.from("modules").select("id, title, order_number").order("order_number"),
    supabase
      .from("lessons")
      .select("id, module_id, title, notes, order_number, pdf_url, video_provider, video_url, video_embed_url, is_published")
      .order("order_number"),
  ]);
  return { modules: modules ?? [], lessons: lessons ?? [] };
}

const emptyForm = {
  module_id: "",
  title: "",
  notes: "",
  order_number: "",
  video_provider: "youtube" as VideoProvider,
  video_url: "",
  video_embed_url: "",
};

function AdminLessons() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-lessons"], queryFn: loadData });
  const [form, setForm] = useState(emptyForm);
  const [pdf, setPdf] = useState<File | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-lessons"] });

  const create = useMutation({
    mutationFn: async () => {
      if (!form.module_id) throw new Error("Choose a module.");
      if (form.title.trim().length < 3) throw new Error("Lesson title is too short.");

      let pdfPath: string | null = null;
      if (pdf) {
        if (pdf.size > 20 * 1024 * 1024) throw new Error("PDF must be smaller than 20 MB.");
        const path = `${form.module_id}/${Date.now()}-${pdf.name.replace(/[^\w.-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("lesson-pdfs").upload(path, pdf, {
          contentType: pdf.type || "application/pdf",
        });
        if (upErr) throw new Error(upErr.message);
        pdfPath = path;
      }

      const count = (data?.lessons ?? []).filter((l) => l.module_id === form.module_id).length;
      const { error } = await supabase.from("lessons").insert({
        module_id: form.module_id,
        title: form.title.trim().slice(0, 200),
        notes: form.notes.trim().slice(0, 5000),
        order_number: Number(form.order_number) || count + 1,
        video_provider: form.video_provider,
        video_url: form.video_url.trim() || null,
        video_embed_url: form.video_embed_url.trim() || null,
        pdf_url: pdfPath,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setForm(emptyForm);
      setPdf(null);
      toast.success("Lesson created.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const togglePublish = useMutation({
    mutationFn: async ({ id, is_published }: { id: string; is_published: boolean }) => {
      const { error } = await supabase.from("lessons").update({ is_published }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("lessons").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Lesson deleted.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const moduleTitle = (id: string) => (data?.modules ?? []).find((m) => m.id === id)?.title ?? "—";

  return (
    <AppShell title="Lessons" description="Each lesson can use any video source plus notes and a PDF.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">All lessons</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lesson</TableHead>
                  <TableHead>Module</TableHead>
                  <TableHead>Video</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.lessons ?? []).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <p className="font-medium text-foreground">
                        {l.order_number}. {l.title}
                      </p>
                      {l.pdf_url ? <p className="text-xs text-muted-foreground">PDF attached</p> : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{moduleTitle(l.module_id)}</TableCell>
                    <TableCell className="text-muted-foreground">{l.video_provider}</TableCell>
                    <TableCell>
                      {l.is_published ? (
                        <Badge className="border-success/30 bg-success/15 text-success">Live</Badge>
                      ) : (
                        <Badge variant="outline">Draft</Badge>
                      )}
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => togglePublish.mutate({ id: l.id, is_published: !l.is_published })}
                      >
                        {l.is_published ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (window.confirm(`Delete lesson "${l.title}"?`)) remove.mutate(l.id);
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
            <CardTitle className="text-base">Add lesson</CardTitle>
            <CardDescription>
              Use an embed URL for YouTube/Vimeo/custom embeds, or a direct file URL for MP4.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Module</Label>
              <Select value={form.module_id} onValueChange={(v) => setForm((f) => ({ ...f, module_id: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose module" />
                </SelectTrigger>
                <SelectContent>
                  {(data?.modules ?? []).map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.order_number}. {m.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lessonTitle">Title</Label>
              <Input
                id="lessonTitle"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Video provider</Label>
              <Select
                value={form.video_provider}
                onValueChange={(v) => setForm((f) => ({ ...f, video_provider: v as VideoProvider }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VIDEO_PROVIDERS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="videoUrl">Video URL</Label>
              <Input
                id="videoUrl"
                placeholder="https://…"
                value={form.video_url}
                onChange={(e) => setForm((f) => ({ ...f, video_url: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="embedUrl">Embed URL (iframe src)</Label>
              <Input
                id="embedUrl"
                placeholder="https://www.youtube.com/embed/…"
                value={form.video_embed_url}
                onChange={(e) => setForm((f) => ({ ...f, video_embed_url: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pdf">PDF (optional)</Label>
              <Input
                id="pdf"
                type="file"
                accept="application/pdf"
                onChange={(e) => setPdf(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lessonOrder">Order number</Label>
              <Input
                id="lessonOrder"
                type="number"
                min={1}
                value={form.order_number}
                onChange={(e) => setForm((f) => ({ ...f, order_number: e.target.value }))}
              />
            </div>
            <Button className="w-full" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Saving…" : "Create lesson"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
