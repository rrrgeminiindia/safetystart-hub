import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/employee/progress")({
  head: () => ({
    meta: [
      { title: "My progress — Safety LMS" },
      { name: "description", content: "Review your safety training progress, test attempts and scores." },
      { property: "og:title", content: "My progress — Safety LMS" },
      { property: "og:description", content: "Review your training progress and test scores." },
    ],
  }),
  component: EmployeeProgressPage,
});

async function loadProgress() {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? "";

  const [modulesRes, testsRes, attemptsRes, modProgRes, completionRes] = await Promise.all([
    supabase.from("modules").select("id, title, order_number").eq("is_published", true).order("order_number"),
    supabase.from("tests").select("id, module_id, title").eq("is_published", true),
    supabase
      .from("test_attempts")
      .select("id, test_id, attempt_number, score, passed, attempted_at")
      .eq("employee_id", uid)
      .order("attempted_at", { ascending: false }),
    supabase.from("module_progress").select("module_id, is_passed, passed_at").eq("employee_id", uid),
    supabase.from("course_completion").select("completed, completed_at, final_status").eq("employee_id", uid).maybeSingle(),
  ]);

  return {
    modules: modulesRes.data ?? [],
    tests: testsRes.data ?? [],
    attempts: attemptsRes.data ?? [],
    moduleProgress: modProgRes.data ?? [],
    completion: completionRes.data,
  };
}

function EmployeeProgressPage() {
  const { data } = useQuery({ queryKey: ["employee-progress"], queryFn: loadProgress });
  const testTitle = (testId: string) => {
    const test = (data?.tests ?? []).find((t) => t.id === testId);
    const mod = (data?.modules ?? []).find((m) => m.id === test?.module_id);
    return mod?.title ?? test?.title ?? "Test";
  };

  const status = data?.completion?.final_status ?? "in_progress";

  return (
    <AppShell title="My progress" description="Your module results and test history.">
      <div className="grid gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Course status</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Badge
              className={
                status === "completed"
                  ? "border-success/30 bg-success/15 text-success"
                  : status === "overdue"
                    ? "border-destructive/30 bg-destructive/15 text-destructive"
                    : "border-warning/30 bg-warning/15 text-warning"
              }
            >
              {status === "completed" ? "Completed" : status === "overdue" ? "Overdue" : "In progress"}
            </Badge>
            {data?.completion?.completed_at ? (
              <span className="text-sm text-muted-foreground">
                Completed {formatDateTime(data.completion.completed_at)}
              </span>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Modules</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Module</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Passed at</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.modules ?? []).map((mod) => {
                  const prog = (data?.moduleProgress ?? []).find((p) => p.module_id === mod.id);
                  return (
                    <TableRow key={mod.id}>
                      <TableCell className="font-medium">{mod.title}</TableCell>
                      <TableCell>
                        {prog?.is_passed ? (
                          <Badge className="border-success/30 bg-success/15 text-success">Passed</Badge>
                        ) : (
                          <Badge variant="outline">Not passed</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(prog?.passed_at)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Test attempts</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Module</TableHead>
                  <TableHead>Attempt</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.attempts ?? []).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{testTitle(a.test_id)}</TableCell>
                    <TableCell>#{a.attempt_number}</TableCell>
                    <TableCell>{a.score}%</TableCell>
                    <TableCell>
                      {a.passed ? (
                        <Badge className="border-success/30 bg-success/15 text-success">Pass</Badge>
                      ) : (
                        <Badge className="border-destructive/30 bg-destructive/15 text-destructive">Fail</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDateTime(a.attempted_at)}</TableCell>
                  </TableRow>
                ))}
                {(data?.attempts ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      No test attempts yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
