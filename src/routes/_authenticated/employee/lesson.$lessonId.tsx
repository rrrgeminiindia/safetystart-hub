import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { markLessonComplete } from "@/lib/lms.functions";
import { AppShell } from "@/components/AppShell";
import { VideoPlayer } from "@/components/VideoPlayer";
import { LessonResources } from "@/components/LessonResources";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { VideoProvider } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/employee/lesson/$lessonId")({
  head: () => ({
    meta: [
      { title: "Lesson — Safety LMS" },
      { name: "description", content: "Watch the safety lesson video, read the notes and mark it complete." },
      { property: "og:title", content: "Lesson — Safety LMS" },
      { property: "og:description", content: "Watch the lesson and mark it complete." },
    ],
  }),
  component: LessonPage,
});

async function loadLesson(lessonId: string) {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? "";

  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, module_id, title, notes, order_number, pdf_url, video_provider, video_url, video_embed_url")
    .eq("id", lessonId)
    .maybeSingle();

  const [{ data: moduleRow }, { data: progress }, { data: questions }] = await Promise.all([
    supabase.from("modules").select("id, title").eq("id", lesson?.module_id ?? "").maybeSingle(),
    supabase.from("lesson_progress").select("completed").eq("employee_id", uid).eq("lesson_id", lessonId).maybeSingle(),
    supabase
      .from("module_questions")
      .select("id, question, is_resolved, created_at")
      .eq("module_id", lesson?.module_id ?? "")
      .eq("employee_id", uid)
      .order("created_at", { ascending: false }),
  ]);

  return { lesson, moduleRow, completed: progress?.completed ?? false, questions: questions ?? [], uid };
}

function LessonPage() {
  const { lessonId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState("");

  const { data, isLoading } = useQuery({ queryKey: ["lesson", lessonId], queryFn: () => loadLesson(lessonId) });

  const complete = useMutation({
    mutationFn: () => markLessonComplete({ data: { lessonId } }),
    onSuccess: async () => {
      toast.success("Lesson marked complete.");
      await queryClient.invalidateQueries({ queryKey: ["lesson", lessonId] });
      await queryClient.invalidateQueries({ queryKey: ["employee-course"] });
      navigate({ to: "/employee/dashboard" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const askQuestion = useMutation({
    mutationFn: async () => {
      const text = question.trim();
      if (text.length < 5) throw new Error("Please write a bit more detail.");
      const { error } = await supabase.from("module_questions").insert({
        employee_id: data!.uid,
        module_id: data!.lesson!.module_id,
        question: text.slice(0, 1000),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setQuestion("");
      toast.success("Question sent to your administrator.");
      await queryClient.invalidateQueries({ queryKey: ["lesson", lessonId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function downloadPdf() {
    const path = data?.lesson?.pdf_url;
    if (!path) return;
    const { data: signed, error } = await supabase.storage.from("lesson-pdfs").createSignedUrl(path, 300);
    if (error || !signed) {
      toast.error("Could not open the PDF.");
      return;
    }
    window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
  }

  const lesson = data?.lesson;

  return (
    <AppShell title={lesson?.title ?? "Lesson"} description={data?.moduleRow?.title ?? undefined}>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/employee/dashboard">
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to my training
        </Link>
      </Button>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading lesson…</p> : null}

      {lesson ? (
        <div className="grid gap-6">
          <VideoPlayer
            provider={lesson.video_provider as VideoProvider}
            videoUrl={lesson.video_url}
            embedUrl={lesson.video_embed_url}
            title={lesson.title}
          />

          {lesson.notes ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Lesson notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {lesson.notes}
                </p>
              </CardContent>
            </Card>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            {lesson.pdf_url ? (
              <Button variant="outline" onClick={downloadPdf}>
                <FileDown className="mr-1.5 h-4 w-4" /> Download PDF
              </Button>
            ) : null}
            {data?.completed ? (
              <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
                <CheckCircle2 className="h-4 w-4" /> Completed
              </span>
            ) : (
              <Button onClick={() => complete.mutate()} disabled={complete.isPending}>
                {complete.isPending ? "Saving…" : "Mark as complete"}
              </Button>
            )}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Ask a question about this module</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={question}
                maxLength={1000}
                placeholder="What would you like clarified?"
                onChange={(e) => setQuestion(e.target.value)}
              />
              <Button onClick={() => askQuestion.mutate()} disabled={askQuestion.isPending}>
                {askQuestion.isPending ? "Sending…" : "Send question"}
              </Button>

              {(data?.questions ?? []).length > 0 ? (
                <ul className="space-y-2 pt-2">
                  {(data?.questions ?? []).map((q) => (
                    <li key={q.id} className="rounded-md border bg-muted/30 p-3 text-sm">
                      <p className="text-foreground">{q.question}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {q.is_resolved ? "Answered" : "Awaiting reply"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
