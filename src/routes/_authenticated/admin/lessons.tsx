import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";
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
import { openResource, useLessonResources } from "@/components/LessonResources";
import { MAX_RESOURCE_BYTES, RESOURCE_ACCEPT, formatFileSize, toYouTubeEmbed } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/lessons")({
  head: () => ({
    meta: [
      { title: "Lessons — Safety LMS admin" },
      {
        name: "description",
        content: "Add safety lessons with YouTube videos, notes and downloadable resource documents.",
      },
      { property: "og:title", content: "Lessons — Safety LMS admin" },
      { property: "og:description", content: "Add lessons with YouTube videos, notes and resources." },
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
  youtube_url: "",
};

function AdminLessons() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-lessons"], queryFn: loadData });
  const [form, setForm] = useState(emptyForm);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-lessons"] });

  const create = useMutation({
    mutationFn: async () => {
      if (!form.module_id) throw new Error("Choose a module.");
      if (form.title.trim().length < 3) throw new Error("Lesson title is too short.");
      const embed = toYouTubeEmbed(form.youtube_url);
      if (!embed) throw new Error("Enter a valid YouTube link.");

      const count = (data?.lessons ?? []).filter((l) => l.module_id === form.module_id).length;
      const { error } = await supabase.from("lessons").insert({
        module_id: form.module_id,
        title: form.title.trim().slice(0, 200),
        notes: form.notes.trim().slice(0, 5000),
        order_number: Number(form.order_number) || count + 1,
        video_provider: "youtube",
        video_url: form.youtube_url.trim(),
        video_embed_url: embed,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setForm(emptyForm);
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
      setSelectedLessonId((cur) => cur);
      toast.success("Lesson deleted.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const moduleTitle = (id: string) => (data?.modules ?? []).find((m) => m.id === id)?.title ?? "—";
  const selectedLesson = (data?.lessons ?? []).find((l) => l.id === selectedLessonId) ?? null;

  return (
    <AppShell title="Lessons" description="Each lesson uses a YouTube video, notes and downloadable resources.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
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
                      </TableCell>
                      <TableCell className="text-muted-foreground">{moduleTitle(l.module_id)}</TableCell>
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
                          variant={selectedLessonId === l.id ? "default" : "secondary"}
                          onClick={() => setSelectedLessonId(l.id)}
                        >
                          Resources
                        </Button>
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

          {selectedLesson ? (
            <ResourceManager
              lessonId={selectedLesson.id}
              lessonTitle={selectedLesson.title}
              legacyPdfPath={selectedLesson.pdf_url}
            />
          ) : null}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add lesson</CardTitle>
            <CardDescription>Paste any YouTube link — watch, share, shorts or embed URLs all work.</CardDescription>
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
              <Label htmlFor="youtubeUrl">YouTube link</Label>
              <Input
                id="youtubeUrl"
                placeholder="https://www.youtube.com/watch?v=…"
                value={form.youtube_url}
                onChange={(e) => setForm((f) => ({ ...f, youtube_url: e.target.value }))}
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
            <p className="text-xs text-muted-foreground">
              After creating a lesson, use its Resources button to upload documents.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function ResourceManager({
  lessonId,
  lessonTitle,
  legacyPdfPath,
}: {
  lessonId: string;
  lessonTitle: string;
  legacyPdfPath?: string | null;
}) {
  const queryClient = useQueryClient();
  const { data: resources, isLoading } = useLessonResources(lessonId);
  const [files, setFiles] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["lesson-resources", lessonId] });

  const upload = useMutation({
    mutationFn: async () => {
      if (files.length === 0) throw new Error("Choose at least one file.");
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id ?? null;

      for (const file of files) {
        if (file.size > MAX_RESOURCE_BYTES) throw new Error(`${file.name} is larger than 20 MB.`);
        const path = `${lessonId}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("lesson-pdfs").upload(path, file, {
          contentType: file.type || "application/octet-stream",
        });
        if (upErr) throw new Error(upErr.message);

        const { error } = await supabase.from("lesson_resources").insert({
          lesson_id: lessonId,
          title: file.name.slice(0, 200),
          file_path: path,
          mime_type: file.type || "application/octet-stream",
          size_bytes: file.size,
          uploaded_by: uid,
        });
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      setFiles([]);
      setInputKey((k) => k + 1);
      toast.success("Resources uploaded.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async ({ id, path }: { id: string; path: string }) => {
      const { error } = await supabase.from("lesson_resources").delete().eq("id", id);
      if (error) throw new Error(error.message);
      await supabase.storage.from("lesson-pdfs").remove([path]);
    },
    onSuccess: async () => {
      toast.success("Resource removed.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Resources — {lessonTitle}</CardTitle>
        <CardDescription>PDF, Word, Excel, PowerPoint, images or text. Max 20 MB per file.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1 space-y-2">
            <Label htmlFor="resourceFiles">Add files</Label>
            <Input
              key={inputKey}
              id="resourceFiles"
              type="file"
              multiple
              accept={RESOURCE_ACCEPT}
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </div>
          <Button onClick={() => upload.mutate()} disabled={upload.isPending || files.length === 0}>
            {upload.isPending ? "Uploading…" : "Upload"}
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading resources…</p>
        ) : (resources ?? []).length === 0 && !legacyPdfPath ? (
          <p className="text-sm text-muted-foreground">No resources for this lesson yet.</p>
        ) : (
          <ul className="divide-y">
            {legacyPdfPath ? (
              <li className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {legacyPdfPath.split("/").pop()}
                  </p>
                  <p className="text-xs text-muted-foreground">Attached PDF</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => openResource(legacyPdfPath)}>
                  <Download className="mr-1.5 h-4 w-4" /> Open
                </Button>
              </li>
            ) : null}
            {(resources ?? []).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(r.size_bytes)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" onClick={() => openResource(r.file_path)}>
                    <Download className="mr-1.5 h-4 w-4" /> Open
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (window.confirm(`Remove "${r.title}"?`)) remove.mutate({ id: r.id, path: r.file_path });
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
