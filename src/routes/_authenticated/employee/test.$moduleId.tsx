import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Lock } from "lucide-react";
import { toast } from "sonner";
import { getTestSession, submitTest } from "@/lib/lms.functions";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/employee/test/$moduleId")({
  head: () => ({
    meta: [
      { title: "Module test — Safety LMS" },
      { name: "description", content: "Take the module safety test. A score of 75% or higher is a pass." },
      { property: "og:title", content: "Module test — Safety LMS" },
      { property: "og:description", content: "Take the module safety test — 75% to pass." },
    ],
  }),
  component: TestPage,
});

function TestPage() {
  const { moduleId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ score: number; passed: boolean; attemptsExhausted: boolean } | null>(
    null,
  );

  const { data, isLoading, error } = useQuery({
    queryKey: ["test-session", moduleId],
    queryFn: () => getTestSession({ data: { moduleId } }),
    retry: false,
  });

  const submit = useMutation({
    mutationFn: () => submitTest({ data: { moduleId, answers: answers as Record<string, "A" | "B" | "C" | "D"> } }),
    onSuccess: async (res) => {
      setResult(res);
      await queryClient.invalidateQueries({ queryKey: ["employee-course"] });
      await queryClient.invalidateQueries({ queryKey: ["employee-progress"] });
      await queryClient.invalidateQueries({ queryKey: ["test-session", moduleId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const questions = data?.questions ?? [];
  const allAnswered = questions.length > 0 && questions.every((q) => answers[q.id]);

  if (result) {
    return (
      <AppShell title={data?.moduleTitle ?? "Module test"} description="Your result">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base">
              {result.passed ? "You passed" : "Not passed this time"}
            </CardTitle>
            <CardDescription>
              You scored {result.score}%. The pass mark is {data?.test.pass_score ?? 75}%.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!result.passed && result.attemptsExhausted ? (
              <p className="text-sm text-muted-foreground">
                You've used all three attempts. An administrator must grant another retake before you can try
                again.
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button onClick={() => navigate({ to: "/employee/dashboard" })}>Back to my training</Button>
              {!result.passed && !result.attemptsExhausted ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setResult(null);
                    setAnswers({});
                  }}
                >
                  Try again
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={data ? `${data.moduleTitle} — ${data.test.title}` : "Module test"}
      description={data ? `Pass mark ${data.test.pass_score}% · up to 3 attempts` : undefined}
    >
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/employee/dashboard">
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to my training
        </Link>
      </Button>

      {isLoading ? <p className="text-sm text-muted-foreground">Preparing your test…</p> : null}
      {error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : null}

      {data?.alreadyPassed ? (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base">Already passed</CardTitle>
            <CardDescription>You've already passed this module test.</CardDescription>
          </CardHeader>
        </Card>
      ) : data?.lockedOut ? (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-destructive" /> Attempts used
            </CardTitle>
            <CardDescription>
              You've used all three attempts for this test. Ask an administrator to grant a retake.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : questions.length > 0 ? (
        <div className="grid max-w-3xl gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{questions.length} questions</Badge>
            <Badge variant="outline">{data?.failedAttempts ?? 0}/3 failed attempts used</Badge>
            {data?.retakeGranted ? (
              <Badge className="border-success/30 bg-success/15 text-success">Retake granted</Badge>
            ) : null}
          </div>

          {questions.map((q, i) => (
            <Card key={q.id}>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">
                  {i + 1}. {q.question}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={answers[q.id] ?? ""}
                  onValueChange={(value) => setAnswers((a) => ({ ...a, [q.id]: value }))}
                  className="gap-2"
                >
                  {(["A", "B", "C", "D"] as const).map((letter) => {
                    const text =
                      letter === "A"
                        ? q.option_a
                        : letter === "B"
                          ? q.option_b
                          : letter === "C"
                            ? q.option_c
                            : q.option_d;
                    return (
                      <div key={letter} className="flex items-center gap-2">
                        <RadioGroupItem id={`${q.id}-${letter}`} value={letter} />
                        <Label htmlFor={`${q.id}-${letter}`} className="text-sm font-normal">
                          {text}
                        </Label>
                      </div>
                    );
                  })}
                </RadioGroup>
              </CardContent>
            </Card>
          ))}

          <div className="flex items-center gap-3">
            <Button onClick={() => submit.mutate()} disabled={!allAnswered || submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit test"}
            </Button>
            {!allAnswered ? (
              <span className="text-sm text-muted-foreground">Answer every question to submit.</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
