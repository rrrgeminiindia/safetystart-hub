import { useQuery } from "@tanstack/react-query";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/lms";

export type LessonResource = {
  id: string;
  title: string;
  file_path: string;
  size_bytes: number | null;
};

export async function openResource(path: string) {
  const { data, error } = await supabase.storage.from("lesson-pdfs").createSignedUrl(path, 300);
  if (error || !data) {
    toast.error("Could not open this file.");
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

export function useLessonResources(lessonId: string) {
  return useQuery({
    queryKey: ["lesson-resources", lessonId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_resources")
        .select("id, title, file_path, size_bytes")
        .eq("lesson_id", lessonId)
        .order("created_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as LessonResource[];
    },
    enabled: Boolean(lessonId),
  });
}

export function LessonResources({ lessonId, legacyPdfPath }: { lessonId: string; legacyPdfPath?: string | null }) {
  const { data, isLoading } = useLessonResources(lessonId);

  const items: LessonResource[] = [
    ...(legacyPdfPath
      ? [{ id: "legacy-pdf", title: legacyPdfPath.split("/").pop() ?? "Lesson PDF", file_path: legacyPdfPath, size_bytes: null }]
      : []),
    ...(data ?? []),
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Resources</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading resources…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No resources for this lesson yet.</p>
        ) : (
          <ul className="divide-y">
            {items.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(r.size_bytes)}</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openResource(r.file_path)}>
                  <Download className="mr-1.5 h-4 w-4" /> Download
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
