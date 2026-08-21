import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/progress")({
  head: () => ({
    meta: [
      { title: "Progress — Safety LMS admin" },
      { name: "description", content: "Track employee lesson completion, test scores and grant test retakes." },
      { property: "og:title", content: "Progress — Safety LMS admin" },
      { property: "og:description", content: "Track completion, scores and grant retakes." },
    ],
  }),
  component: AdminProgress,
});

async function loadData() {
  const [profiles, modules, tests, lessons, lessonProg, modProg, attempts, completion, grants] =
    await Promise.all([
      supabase.from("profiles").select("id, full_name, email, status").order("full_name"),
      supabase.from("modules").select("id, title, order_number").order("order_number"),
      supabase.from("tests").select("id, module_id"),
      supabase.from("lessons").select("id, module_id"),
      supabase.from("lesson_progress").select("employee_id, lesson_id, completed"),
      supabase.from("module_progress").select("employee_id, module_id, is_passed"),
      supabase.from("test_attempts").select("employee_id, test_id, score, passed, attempted_at"),
      supabase.from("course_completion").select("employee_id, completed, final_status, completed_at"),
      supabase.from("test_retake_permissions").select("employee_id, test_id, used_at"),
    ]);

  return {
    profiles: (profiles.data ?? []).filter((p) => p.status !== "blocked"),
    modules: modules.data ?? [],
    tests: tests.data ?? [],
    lessons: lessons.data ?? [],
    lessonProg: lessonProg.data ?? [],
    modProg: modProg.data ?? [],
    attempts: attempts.data ?? [],
    completion: completion.data ?? [],
    grants: grants.data ?? [],
  };
}

function AdminProgress() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-progress"], queryFn: loadData });

  const grantRetake = useMutation({
    mutationFn: async ({ employeeId, testId }: { employeeId: string; testId: string }) => {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.from("test_retake_permissions").insert({
        employee_id: employeeId,
        test_id: testId,
        allowed_by_admin: userData.user?.id ?? null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Retake granted.");
      await queryClient.invalidateQueries({ queryKey: ["admin-progress"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const totalLessons = (data?.lessons ?? []).length;

  return (
    <AppShell title="Employee progress" description="Lesson completion, test results and retake grants.">
      <div className="grid gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Overview</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Lessons</TableHead>
                  <TableHead>Modules passed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.profiles ?? []).map((p) => {
                  const done = (data?.lessonProg ?? []).filter(
                    (l) => l.employee_id === p.id && l.completed,
                  ).length;
                  const passed = (data?.modProg ?? []).filter(
                    (m) => m.employee_id === p.id && m.is_passed,
                  ).length;
                  const comp = (data?.completion ?? []).find((c) => c.employee_id === p.id);
                  const status = comp?.final_status ?? "in_progress";
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="font-medium text-foreground">{p.full_name || p.email}</p>
                        <p className="text-xs text-muted-foreground">{p.email}</p>
                      </TableCell>
                      <TableCell>
                        {done}/{totalLessons}
                      </TableCell>
                      <TableCell>
                        {passed}/{(data?.modules ?? []).length}
                      </TableCell>
                      <TableCell>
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
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(comp?.completed_at)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Test attempts &amp; retakes</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Module</TableHead>
                  <TableHead>Failed attempts</TableHead>
                  <TableHead>Best score</TableHead>
                  <TableHead className="text-right">Retake</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.profiles ?? []).flatMap((p) =>
                  (data?.modules ?? []).map((mod) => {
                    const test = (data?.tests ?? []).find((t) => t.module_id === mod.id);
                    if (!test) return null;
                    const rows = (data?.attempts ?? []).filter(
                      (a) => a.employee_id === p.id && a.test_id === test.id,
                    );
                    if (rows.length === 0) return null;
                    const failed = rows.filter((a) => !a.passed).length;
                    const best = Math.max(...rows.map((a) => a.score));
                    const hasPassed = rows.some((a) => a.passed);
                    const openGrant = (data?.grants ?? []).some(
                      (g) => g.employee_id === p.id && g.test_id === test.id && !g.used_at,
                    );
                    return (
                      <TableRow key={`${p.id}-${mod.id}`}>
                        <TableCell className="font-medium">{p.full_name || p.email}</TableCell>
                        <TableCell className="text-muted-foreground">{mod.title}</TableCell>
                        <TableCell>{failed}/3</TableCell>
                        <TableCell>{best}%</TableCell>
                        <TableCell className="text-right">
                          {hasPassed ? (
                            <Badge className="border-success/30 bg-success/15 text-success">Passed</Badge>
                          ) : openGrant ? (
                            <Badge variant="outline">Retake available</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => grantRetake.mutate({ employeeId: p.id, testId: test.id })}
                              disabled={grantRetake.isPending}
                            >
                              Grant retake
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  }),
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
