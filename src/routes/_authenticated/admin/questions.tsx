import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/questions")({
  head: () => ({
    meta: [
      { title: "Questions — Safety LMS admin" },
      { name: "description", content: "Answer employee questions about safety training modules." },
      { property: "og:title", content: "Questions — Safety LMS admin" },
      { property: "og:description", content: "Answer employee questions about training modules." },
    ],
  }),
  component: AdminQuestions,
});

async function loadData() {
  const [questions, replies, profiles, modules] = await Promise.all([
    supabase
      .from("module_questions")
      .select("id, employee_id, module_id, question, is_resolved, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("question_replies").select("id, question_id, reply, user_id, created_at").order("created_at"),
    supabase.from("profiles").select("id, full_name, email"),
    supabase.from("modules").select("id, title"),
  ]);
  return {
    questions: questions.data ?? [],
    replies: replies.data ?? [],
    profiles: profiles.data ?? [],
    modules: modules.data ?? [],
  };
}

function AdminQuestions() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-questions"], queryFn: loadData });
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-questions"] });

  const reply = useMutation({
    mutationFn: async (questionId: string) => {
      const text = (drafts[questionId] ?? "").trim();
      if (text.length < 2) throw new Error("Write a reply first.");
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.from("question_replies").insert({
        question_id: questionId,
        reply: text.slice(0, 2000),
        user_id: userData.user!.id,
      });
      if (error) throw new Error(error.message);
      await supabase.from("module_questions").update({ is_resolved: true }).eq("id", questionId);
    },
    onSuccess: async (_res, questionId) => {
      setDrafts((d) => ({ ...d, [questionId]: "" }));
      toast.success("Reply sent.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Employee questions" description="Reply to questions raised inside the course.">
      <div className="grid gap-4">
        {(data?.questions ?? []).map((q) => {
          const author = (data?.profiles ?? []).find((p) => p.id === q.employee_id);
          const mod = (data?.modules ?? []).find((m) => m.id === q.module_id);
          const answers = (data?.replies ?? []).filter((r) => r.question_id === q.id);
          return (
            <Card key={q.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{author?.full_name || author?.email || "Employee"}</CardTitle>
                  <Badge variant="outline">{mod?.title ?? "Module"}</Badge>
                  {q.is_resolved ? (
                    <Badge className="border-success/30 bg-success/15 text-success">Answered</Badge>
                  ) : (
                    <Badge className="border-warning/30 bg-warning/15 text-warning">Open</Badge>
                  )}
                  <span className="text-xs text-muted-foreground">{formatDateTime(q.created_at)}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-line text-sm text-foreground">{q.question}</p>
                {answers.map((a) => (
                  <div key={a.id} className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
                    {a.reply}
                  </div>
                ))}
                <Textarea
                  placeholder="Write a reply…"
                  value={drafts[q.id] ?? ""}
                  onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                />
                <Button size="sm" onClick={() => reply.mutate(q.id)} disabled={reply.isPending}>
                  Send reply
                </Button>
              </CardContent>
            </Card>
          );
        })}
        {(data?.questions ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No questions yet.</p>
        ) : null}
      </div>
    </AppShell>
  );
}
