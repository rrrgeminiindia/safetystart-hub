import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Admin dashboard — Safety LMS" },
      { name: "description", content: "Overview of employee safety training: approvals, progress and completions." },
      { property: "og:title", content: "Admin dashboard — Safety LMS" },
      { property: "og:description", content: "Overview of approvals, progress and completions." },
    ],
  }),
  component: AdminDashboard,
});

async function loadStats() {
  const [profiles, completion, modules, lessons, questions] = await Promise.all([
    supabase.from("profiles").select("id, status"),
    supabase.from("course_completion").select("employee_id, completed, final_status"),
    supabase.from("modules").select("id, is_published"),
    supabase.from("lessons").select("id, is_published"),
    supabase.from("module_questions").select("id, is_resolved"),
  ]);

  const list = profiles.data ?? [];
  return {
    pending: list.filter((p) => p.status === "pending").length,
    active: list.filter((p) => p.status === "active").length,
    blocked: list.filter((p) => p.status === "blocked").length,
    completed: (completion.data ?? []).filter((c) => c.completed).length,
    overdue: (completion.data ?? []).filter((c) => c.final_status === "overdue").length,
    modules: (modules.data ?? []).length,
    lessons: (lessons.data ?? []).length,
    openQuestions: (questions.data ?? []).filter((q) => !q.is_resolved).length,
  };
}

function AdminDashboard() {
  const { data } = useQuery({ queryKey: ["admin-stats"], queryFn: loadStats });

  const stats = [
    { label: "Pending approvals", value: data?.pending ?? 0 },
    { label: "Active employees", value: data?.active ?? 0 },
    { label: "Blocked", value: data?.blocked ?? 0 },
    { label: "Course completed", value: data?.completed ?? 0 },
    { label: "Overdue", value: data?.overdue ?? 0 },
    { label: "Open questions", value: data?.openQuestions ?? 0 },
    { label: "Modules", value: data?.modules ?? 0 },
    { label: "Lessons", value: data?.lessons ?? 0 },
  ];

  return (
    <AppShell title="Admin dashboard" description="Safety and Precautions training at a glance.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardDescription>{s.label}</CardDescription>
              <CardTitle className="text-3xl">{s.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Quick actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to="/admin/employees">Approve employees</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/lessons">Manage lessons</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/tests">Manage tests</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/reports">Export reports</Link>
          </Button>
        </CardContent>
      </Card>
    </AppShell>
  );
}
