import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, FileText, Lock, Megaphone, PlayCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/lms";

export const Route = createFileRoute("/_authenticated/employee/dashboard")({
  head: () => ({
    meta: [
      { title: "My training — Safety LMS" },
      { name: "description", content: "Your Safety and Precautions course modules, lessons and module tests." },
      { property: "og:title", content: "My training — Safety LMS" },
      { property: "og:description", content: "Continue your safety training modules and tests." },
    ],
  }),
  component: EmployeeDashboard,
});

async function loadCourse() {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? "";

  const [modulesRes, lessonsRes, testsRes, settingsRes, annRes, lessonProgRes, modProgRes, attemptsRes] =
    await Promise.all([
      supabase.from("modules").select("id, title, description, order_number").eq("is_published", true).order("order_number"),
      supabase.from("lessons").select("id, module_id, title, order_number, pdf_url").eq("is_published", true).order("order_number"),
      supabase.from("tests").select("id, module_id, title, pass_score").eq("is_published", true),
      supabase.from("course_settings").select("course_title, description, training_deadline_date").limit(1).maybeSingle(),
      supabase.from("announcements").select("id, title, message, created_at").order("created_at", { ascending: false }).limit(3),
      supabase.from("lesson_progress").select("lesson_id, completed").eq("employee_id", uid),
      supabase.from("module_progress").select("module_id, is_passed").eq("employee_id", uid),
      supabase.from("test_attempts").select("test_id, score, passed").eq("employee_id", uid),
    ]);

  return {
    modules: modulesRes.data ?? [],
    lessons: lessonsRes.data ?? [],
    tests: testsRes.data ?? [],
    settings: settingsRes.data,
    announcements: annRes.data ?? [],
    lessonProgress: lessonProgRes.data ?? [],
    moduleProgress: modProgRes.data ?? [],
    attempts: attemptsRes.data ?? [],
  };
}

function EmployeeDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["employee-course"], queryFn: loadCourse });

  const modules = data?.modules ?? [];
  const doneLessonIds = new Set(
    (data?.lessonProgress ?? []).filter((l) => l.completed).map((l) => l.lesson_id),
  );
  const passedModuleIds = new Set(
    (data?.moduleProgress ?? []).filter((m) => m.is_passed).map((m) => m.module_id),
  );

  const totalLessons = (data?.lessons ?? []).length;
  const overallPct = totalLessons
    ? Math.round(
        ((doneLessonIds.size / totalLessons) * 0.5 +
          (modules.length ? passedModuleIds.size / modules.length : 0) * 0.5) *
          100,
      )
    : 0;

  return (
    <AppShell
      title={data?.settings?.course_title ?? "Safety and Precautions"}
      description={data?.settings?.description ?? "Complete every lesson and pass each module test."}
    >
      <div className="grid gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Overall progress</CardTitle>
            <CardDescription>
              {doneLessonIds.size} of {totalLessons} lessons completed · {passedModuleIds.size} of{" "}
              {modules.length} module tests passed
              {data?.settings?.training_deadline_date
                ? ` · deadline ${formatDate(data.settings.training_deadline_date)}`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Progress value={overallPct} />
            <p className="mt-2 text-sm text-muted-foreground">{overallPct}% complete</p>
          </CardContent>
        </Card>

        {(data?.announcements ?? []).length > 0 ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="h-4 w-4 text-primary" /> Announcements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data?.announcements ?? []).map((a) => (
                <div key={a.id} className="rounded-md border bg-muted/30 p-3">
                  <p className="text-sm font-medium text-foreground">{a.title}</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {isLoading ? <p className="text-sm text-muted-foreground">Loading your course…</p> : null}

        {modules.map((mod, index) => {
          const lessons = (data?.lessons ?? []).filter((l) => l.module_id === mod.id);
          const test = (data?.tests ?? []).find((t) => t.module_id === mod.id);
          const allLessonsDone = lessons.length > 0 && lessons.every((l) => doneLessonIds.has(l.id));
          const passed = passedModuleIds.has(mod.id);
          const prevModule = index > 0 ? modules[index - 1] : null;
          const unlocked = !prevModule || passedModuleIds.has(prevModule.id);
          const attemptsForTest = (data?.attempts ?? []).filter((a) => a.test_id === test?.id);
          const failedCount = attemptsForTest.filter((a) => !a.passed).length;

          return (
            <Card key={mod.id} className={unlocked ? undefined : "opacity-70"}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">
                    Module {index + 1}: {mod.title}
                  </CardTitle>
                  {passed ? (
                    <Badge className="border-success/30 bg-success/15 text-success">Passed</Badge>
                  ) : !unlocked ? (
                    <Badge variant="outline">
                      <Lock className="mr-1 h-3 w-3" /> Locked
                    </Badge>
                  ) : (
                    <Badge variant="outline">In progress</Badge>
                  )}
                </div>
                {mod.description ? <CardDescription>{mod.description}</CardDescription> : null}
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="divide-y rounded-md border">
                  {lessons.map((lesson) => (
                    <li key={lesson.id} className="flex items-center gap-3 px-3 py-2.5">
                      {doneLessonIds.has(lesson.id) ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <PlayCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{lesson.title}</span>
                      {lesson.pdf_url ? <FileText className="h-4 w-4 text-muted-foreground" /> : null}
                      {unlocked ? (
                        <Button asChild size="sm" variant="ghost">
                          <Link to="/employee/lesson/$lessonId" params={{ lessonId: lesson.id }}>
                            {doneLessonIds.has(lesson.id) ? "Review" : "Start"}
                          </Link>
                        </Button>
                      ) : null}
                    </li>
                  ))}
                  {lessons.length === 0 ? (
                    <li className="px-3 py-2.5 text-sm text-muted-foreground">No lessons published yet.</li>
                  ) : null}
                </ul>

                {test ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/30 px-3 py-2.5">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium text-foreground">{test.title}</span>
                    <span className="text-xs text-muted-foreground">
                      Pass mark {test.pass_score}% · {failedCount}/3 failed attempts used
                    </span>
                    <div className="ml-auto">
                      {passed ? (
                        <Badge className="border-success/30 bg-success/15 text-success">Completed</Badge>
                      ) : unlocked && allLessonsDone ? (
                        <Button asChild size="sm">
                          <Link to="/employee/test/$moduleId" params={{ moduleId: mod.id }}>
                            Take test
                          </Link>
                        </Button>
                      ) : (
                        <Button size="sm" disabled>
                          {unlocked ? "Finish lessons first" : "Locked"}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
