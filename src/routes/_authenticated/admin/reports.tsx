import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadCsv, formatDateTime, toCsv } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/admin/reports")({
  head: () => ({
    meta: [
      { title: "Reports — Safety LMS admin" },
      { name: "description", content: "Export safety training completion and test attempt reports as CSV." },
      { property: "og:title", content: "Reports — Safety LMS admin" },
      { property: "og:description", content: "Export completion and test attempt reports as CSV." },
    ],
  }),
  component: AdminReports,
});

async function loadData() {
  const [profiles, modules, tests, lessons, lessonProg, modProg, attempts, completion] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, status"),
    supabase.from("modules").select("id, title, order_number").order("order_number"),
    supabase.from("tests").select("id, module_id"),
    supabase.from("lessons").select("id"),
    supabase.from("lesson_progress").select("employee_id, completed"),
    supabase.from("module_progress").select("employee_id, module_id, is_passed, passed_at"),
    supabase.from("test_attempts").select("employee_id, test_id, attempt_number, score, passed, attempted_at"),
    supabase.from("course_completion").select("employee_id, completed, final_status, completed_at"),
  ]);
  return {
    profiles: profiles.data ?? [],
    modules: modules.data ?? [],
    tests: tests.data ?? [],
    lessons: lessons.data ?? [],
    lessonProg: lessonProg.data ?? [],
    modProg: modProg.data ?? [],
    attempts: attempts.data ?? [],
    completion: completion.data ?? [],
  };
}

function AdminReports() {
  const { data } = useQuery({ queryKey: ["admin-reports"], queryFn: loadData });

  function exportCompletion() {
    if (!data) return;
    const rows = data.profiles.map((p) => {
      const comp = data.completion.find((c) => c.employee_id === p.id);
      const done = data.lessonProg.filter((l) => l.employee_id === p.id && l.completed).length;
      const passed = data.modProg.filter((m) => m.employee_id === p.id && m.is_passed).length;
      return [
        p.full_name,
        p.email,
        p.status,
        `${done}/${data.lessons.length}`,
        `${passed}/${data.modules.length}`,
        comp?.final_status ?? "in_progress",
        comp?.completed_at ? formatDateTime(comp.completed_at) : "",
      ];
    });
    downloadCsv(
      "safety-course-completion.csv",
      toCsv(["Name", "Email", "Account status", "Lessons", "Modules passed", "Course status", "Completed at"], rows),
    );
  }

  function exportAttempts() {
    if (!data) return;
    const rows = data.attempts.map((a) => {
      const p = data.profiles.find((x) => x.id === a.employee_id);
      const test = data.tests.find((t) => t.id === a.test_id);
      const mod = data.modules.find((m) => m.id === test?.module_id);
      return [
        p?.full_name ?? "",
        p?.email ?? "",
        mod?.title ?? "",
        a.attempt_number,
        a.score,
        a.passed ? "Pass" : "Fail",
        formatDateTime(a.attempted_at),
      ];
    });
    downloadCsv(
      "safety-test-attempts.csv",
      toCsv(["Name", "Email", "Module", "Attempt", "Score", "Result", "Date"], rows),
    );
  }

  return (
    <AppShell title="Reports" description="Download training records for compliance.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Course completion</CardTitle>
            <CardDescription>
              One row per employee: lessons completed, modules passed and course status.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={exportCompletion} disabled={!data}>
              <Download className="mr-1.5 h-4 w-4" /> Export CSV
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Test attempts</CardTitle>
            <CardDescription>Every attempt with score, result and date.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={exportAttempts} disabled={!data}>
              <Download className="mr-1.5 h-4 w-4" /> Export CSV
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
