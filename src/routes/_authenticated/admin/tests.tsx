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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/tests")({
  head: () => ({
    meta: [
      { title: "Tests — Safety LMS admin" },
      { name: "description", content: "Manage module tests and multiple-choice questions for safety training." },
      { property: "og:title", content: "Tests — Safety LMS admin" },
      { property: "og:description", content: "Manage module tests and multiple-choice questions." },
    ],
  }),
  component: AdminTests,
});

async function loadData() {
  const [{ data: modules }, { data: tests }, { data: questions }] = await Promise.all([
    supabase.from("modules").select("id, title, order_number").order("order_number"),
    supabase.from("tests").select("id, module_id, title, pass_score, randomize_questions, is_published"),
    supabase
      .from("test_questions")
      .select("id, test_id, question, option_a, option_b, option_c, option_d, correct_answer, created_at")
      .order("created_at"),
  ]);
  return { modules: modules ?? [], tests: tests ?? [], questions: questions ?? [] };
}

const emptyQuestion = {
  question: "",
  option_a: "",
  option_b: "",
  option_c: "",
  option_d: "",
  correct_answer: "A",
};

function AdminTests() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-tests"], queryFn: loadData });
  const [moduleId, setModuleId] = useState("");
  const [q, setQ] = useState(emptyQuestion);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-tests"] });
  const test = (data?.tests ?? []).find((t) => t.module_id === moduleId);
  const questions = (data?.questions ?? []).filter((row) => row.test_id === test?.id);

  const createTest = useMutation({
    mutationFn: async () => {
      if (!moduleId) throw new Error("Choose a module.");
      const mod = (data?.modules ?? []).find((m) => m.id === moduleId);
      const { error } = await supabase
        .from("tests")
        .insert({ module_id: moduleId, title: `${mod?.title ?? "Module"} Test` });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Test created.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateTest = useMutation({
    mutationFn: async (patch: { pass_score?: number; randomize_questions?: boolean; is_published?: boolean }) => {
      if (!test) throw new Error("No test for this module yet.");
      const { error } = await supabase.from("tests").update(patch).eq("id", test.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const addQuestion = useMutation({
    mutationFn: async () => {
      if (!test) throw new Error("Create the test first.");
      if (q.question.trim().length < 5) throw new Error("Question text is too short.");
      if (![q.option_a, q.option_b, q.option_c, q.option_d].every((o) => o.trim().length > 0)) {
        throw new Error("All four options are required.");
      }
      const { error } = await supabase.from("test_questions").insert({
        test_id: test.id,
        question: q.question.trim().slice(0, 1000),
        option_a: q.option_a.trim().slice(0, 300),
        option_b: q.option_b.trim().slice(0, 300),
        option_c: q.option_c.trim().slice(0, 300),
        option_d: q.option_d.trim().slice(0, 300),
        correct_answer: q.correct_answer,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setQ(emptyQuestion);
      toast.success("Question added.");
      await invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeQuestion = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("test_questions").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Tests" description="One test per module. Employees need 75% to pass by default.">
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Select module</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm space-y-2">
            <Label>Module</Label>
            <Select value={moduleId} onValueChange={setModuleId}>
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
          {moduleId && !test ? (
            <Button onClick={() => createTest.mutate()} disabled={createTest.isPending}>
              Create test for this module
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {test ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{test.title}</CardTitle>
                {test.is_published ? (
                  <Badge className="border-success/30 bg-success/15 text-success">Live</Badge>
                ) : (
                  <Badge variant="outline">Draft</Badge>
                )}
              </div>
              <CardDescription>
                Pass mark {test.pass_score}% · {questions.length} questions ·{" "}
                {test.randomize_questions ? "randomised order" : "fixed order"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-28 space-y-2">
                  <Label htmlFor="passScore">Pass score</Label>
                  <Input
                    id="passScore"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={test.pass_score}
                    onBlur={(e) => {
                      const value = Number(e.target.value);
                      if (value >= 1 && value <= 100 && value !== test.pass_score) {
                        updateTest.mutate({ pass_score: value });
                      }
                    }}
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => updateTest.mutate({ randomize_questions: !test.randomize_questions })}
                >
                  {test.randomize_questions ? "Use fixed order" : "Randomise questions"}
                </Button>
                <Button onClick={() => updateTest.mutate({ is_published: !test.is_published })}>
                  {test.is_published ? "Unpublish test" : "Publish test"}
                </Button>
              </div>

              <ul className="divide-y rounded-md border">
                {questions.map((row, i) => (
                  <li key={row.id} className="p-3">
                    <div className="flex items-start gap-3">
                      <p className="flex-1 text-sm font-medium text-foreground">
                        {i + 1}. {row.question}
                      </p>
                      <Button size="sm" variant="ghost" onClick={() => removeQuestion.mutate(row.id)}>
                        Remove
                      </Button>
                    </div>
                    <ul className="mt-1 grid gap-0.5 text-xs text-muted-foreground sm:grid-cols-2">
                      <li>A. {row.option_a}</li>
                      <li>B. {row.option_b}</li>
                      <li>C. {row.option_c}</li>
                      <li>D. {row.option_d}</li>
                    </ul>
                    <p className="mt-1 text-xs font-medium text-success">Correct: {row.correct_answer}</p>
                  </li>
                ))}
                {questions.length === 0 ? (
                  <li className="p-3 text-sm text-muted-foreground">No questions yet.</li>
                ) : null}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Add question</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="question">Question</Label>
                <Textarea
                  id="question"
                  value={q.question}
                  onChange={(e) => setQ((s) => ({ ...s, question: e.target.value }))}
                />
              </div>
              {(["a", "b", "c", "d"] as const).map((letter) => (
                <div key={letter} className="space-y-2">
                  <Label htmlFor={`option-${letter}`}>Option {letter.toUpperCase()}</Label>
                  <Input
                    id={`option-${letter}`}
                    value={q[`option_${letter}`]}
                    onChange={(e) => setQ((s) => ({ ...s, [`option_${letter}`]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="space-y-2">
                <Label>Correct answer</Label>
                <Select value={q.correct_answer} onValueChange={(v) => setQ((s) => ({ ...s, correct_answer: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["A", "B", "C", "D"].map((l) => (
                      <SelectItem key={l} value={l}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={() => addQuestion.mutate()} disabled={addQuestion.isPending}>
                {addQuestion.isPending ? "Saving…" : "Add question"}
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
