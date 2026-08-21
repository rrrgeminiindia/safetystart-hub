import type { SupabaseClient } from "@supabase/supabase-js";

type Admin = SupabaseClient<any, "public", any>;

async function getAdmin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Admin;
}

export async function assertActive(admin: Admin, userId: string) {
  const { data } = await admin.from("profiles").select("status").eq("id", userId).maybeSingle();
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userId);
  const isAdmin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
  if (!isAdmin && data?.status !== "active") throw new Error("Your account does not have course access.");
  return { isAdmin };
}

export type TestSessionQuestion = {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
};

export async function buildTestSession(userId: string, moduleId: string) {
  const admin = await getAdmin();
  await assertActive(admin, userId);

  const { data: test } = await admin
    .from("tests")
    .select("id, title, pass_score, randomize_questions, is_published, module_id")
    .eq("module_id", moduleId)
    .maybeSingle();
  if (!test) throw new Error("This module has no test yet.");

  const { data: moduleRow } = await admin
    .from("modules")
    .select("id, title")
    .eq("id", moduleId)
    .maybeSingle();

  const { data: rawQuestions } = await admin
    .from("test_questions")
    .select("id, question, option_a, option_b, option_c, option_d")
    .eq("test_id", test.id)
    .order("created_at", { ascending: true });

  let questions = (rawQuestions ?? []) as TestSessionQuestion[];
  if (test.randomize_questions) {
    questions = [...questions].sort(() => Math.random() - 0.5);
  }

  const { data: attempts } = await admin
    .from("test_attempts")
    .select("id, attempt_number, score, passed, attempted_at")
    .eq("employee_id", userId)
    .eq("test_id", test.id)
    .order("attempt_number", { ascending: false });

  const attemptList = attempts ?? [];
  const failedAttempts = attemptList.filter((a: { passed: boolean }) => !a.passed).length;
  const alreadyPassed = attemptList.some((a: { passed: boolean }) => a.passed);

  const { data: grants } = await admin
    .from("test_retake_permissions")
    .select("id, allowed_at, used_at")
    .eq("employee_id", userId)
    .eq("test_id", test.id)
    .is("used_at", null);

  const unusedGrants = (grants ?? []).length;
  const lockedOut = !alreadyPassed && failedAttempts >= 3 && unusedGrants === 0;

  return {
    test: {
      id: test.id,
      title: test.title,
      pass_score: test.pass_score,
      module_id: test.module_id,
    },
    moduleTitle: moduleRow?.title ?? "Module",
    questions: lockedOut || alreadyPassed ? [] : questions,
    totalQuestions: questions.length,
    attempts: attemptList,
    failedAttempts,
    alreadyPassed,
    lockedOut,
    retakeGranted: unusedGrants > 0,
  };
}

export async function gradeAttempt(userId: string, moduleId: string, answers: Record<string, string>) {
  const admin = await getAdmin();
  await assertActive(admin, userId);

  const { data: test } = await admin
    .from("tests")
    .select("id, pass_score")
    .eq("module_id", moduleId)
    .maybeSingle();
  if (!test) throw new Error("This module has no test yet.");

  const { data: attempts } = await admin
    .from("test_attempts")
    .select("attempt_number, passed")
    .eq("employee_id", userId)
    .eq("test_id", test.id);

  const attemptList = attempts ?? [];
  const failedAttempts = attemptList.filter((a: { passed: boolean }) => !a.passed).length;
  const alreadyPassed = attemptList.some((a: { passed: boolean }) => a.passed);

  const { data: grants } = await admin
    .from("test_retake_permissions")
    .select("id")
    .eq("employee_id", userId)
    .eq("test_id", test.id)
    .is("used_at", null)
    .order("allowed_at", { ascending: true });

  const grantList = grants ?? [];
  if (!alreadyPassed && failedAttempts >= 3 && grantList.length === 0) {
    throw new Error("You have used all attempts. An admin must grant another retake.");
  }
  if (alreadyPassed) throw new Error("You have already passed this module test.");

  const { data: questions } = await admin
    .from("test_questions")
    .select("id, correct_answer")
    .eq("test_id", test.id);

  const questionList = (questions ?? []) as { id: string; correct_answer: string }[];
  if (questionList.length === 0) throw new Error("This test has no questions yet.");

  let correct = 0;
  for (const q of questionList) {
    if ((answers[q.id] ?? "").toUpperCase() === q.correct_answer.toUpperCase()) correct += 1;
  }
  const score = Math.round((correct / questionList.length) * 100);
  const passed = score >= (test.pass_score ?? 75);
  const attemptNumber = attemptList.length + 1;

  await admin.from("test_attempts").insert({
    employee_id: userId,
    test_id: test.id,
    attempt_number: attemptNumber,
    score,
    passed,
  });

  if (failedAttempts >= 3 && grantList.length > 0) {
    await admin
      .from("test_retake_permissions")
      .update({ used_at: new Date().toISOString() })
      .eq("id", grantList[0]!.id);
  }

  if (passed) {
    await admin.from("module_progress").upsert(
      {
        employee_id: userId,
        module_id: moduleId,
        is_passed: true,
        passed_at: new Date().toISOString(),
      },
      { onConflict: "employee_id,module_id" },
    );
  }

  await admin.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
  await recomputeCompletion(admin, userId);

  const totalFailed = failedAttempts + (passed ? 0 : 1);
  return {
    score,
    passed,
    attemptNumber,
    failedAttempts: totalFailed,
    attemptsExhausted: !passed && totalFailed >= 3,
  };
}

export async function recomputeCompletion(admin: Admin, userId: string) {
  const { data: modules } = await admin.from("modules").select("id").eq("is_published", true);
  const moduleIds = (modules ?? []).map((m: { id: string }) => m.id);

  const { data: lessons } = await admin
    .from("lessons")
    .select("id, module_id")
    .eq("is_published", true)
    .in("module_id", moduleIds.length ? moduleIds : ["00000000-0000-0000-0000-000000000000"]);
  const lessonIds = (lessons ?? []).map((l: { id: string }) => l.id);

  const { data: doneLessons } = await admin
    .from("lesson_progress")
    .select("lesson_id")
    .eq("employee_id", userId)
    .eq("completed", true);

  const { data: passedModules } = await admin
    .from("module_progress")
    .select("module_id")
    .eq("employee_id", userId)
    .eq("is_passed", true);

  const doneLessonCount = (doneLessons ?? []).filter((l: { lesson_id: string }) =>
    lessonIds.includes(l.lesson_id),
  ).length;
  const passedModuleCount = (passedModules ?? []).filter((m: { module_id: string }) =>
    moduleIds.includes(m.module_id),
  ).length;

  const completed =
    moduleIds.length > 0 &&
    doneLessonCount >= lessonIds.length &&
    passedModuleCount >= moduleIds.length;

  const { data: settings } = await admin
    .from("course_settings")
    .select("training_deadline_date")
    .limit(1)
    .maybeSingle();

  const deadline = settings?.training_deadline_date ? new Date(settings.training_deadline_date) : null;
  const overdue = !completed && deadline !== null && deadline.getTime() < Date.now();

  const { data: existing } = await admin
    .from("course_completion")
    .select("id, completed, completed_at")
    .eq("employee_id", userId)
    .maybeSingle();

  const finalStatus = completed ? "completed" : overdue ? "overdue" : "in_progress";

  await admin.from("course_completion").upsert(
    {
      employee_id: userId,
      completed,
      completed_at: completed ? (existing?.completed_at ?? new Date().toISOString()) : null,
      final_status: finalStatus,
    },
    { onConflict: "employee_id" },
  );

  return { completed, finalStatus };
}

export async function completeLesson(userId: string, lessonId: string) {
  const admin = await getAdmin();
  await assertActive(admin, userId);

  await admin.from("lesson_progress").upsert(
    { employee_id: userId, lesson_id: lessonId, completed: true, completed_at: new Date().toISOString() },
    { onConflict: "employee_id,lesson_id" },
  );
  await admin.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
  return recomputeCompletion(admin, userId);
}

export async function removeEmployee(adminUserId: string, employeeId: string) {
  const admin = await getAdmin();
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", adminUserId);
  if (!(roles ?? []).some((r: { role: string }) => r.role === "admin")) throw new Error("Forbidden");
  if (adminUserId === employeeId) throw new Error("You cannot delete your own account.");
  const { error } = await admin.auth.admin.deleteUser(employeeId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

const LOCK_THRESHOLD = 5;
const LOCK_HOURS = 3;

export async function loginLockStatus(email: string) {
  const admin = await getAdmin();
  const { data } = await admin
    .from("profiles")
    .select("id, locked_until")
    .ilike("email", email)
    .maybeSingle();
  if (data?.locked_until && new Date(data.locked_until).getTime() > Date.now()) {
    return { locked: true, until: data.locked_until as string };
  }
  return { locked: false, until: null };
}

export async function registerFailedLogin(email: string) {
  const admin = await getAdmin();
  const { data } = await admin
    .from("profiles")
    .select("id, failed_login_attempts")
    .ilike("email", email)
    .maybeSingle();
  if (!data) return { locked: false, until: null };

  const attempts = (data.failed_login_attempts ?? 0) + 1;
  const lock = attempts >= LOCK_THRESHOLD;
  const until = lock ? new Date(Date.now() + LOCK_HOURS * 3600 * 1000).toISOString() : null;

  await admin
    .from("profiles")
    .update({ failed_login_attempts: lock ? 0 : attempts, locked_until: until })
    .eq("id", data.id);

  return { locked: lock, until };
}

export async function clearFailedLogins(userId: string) {
  const admin = await getAdmin();
  await admin
    .from("profiles")
    .update({ failed_login_attempts: 0, locked_until: null, last_active_at: new Date().toISOString() })
    .eq("id", userId);
  return { ok: true };
}

export async function listTestQuestionsForAdmin(adminUserId: string) {
  const admin = await getAdmin();
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", adminUserId);
  if (!(roles ?? []).some((r: { role: string }) => r.role === "admin")) throw new Error("Forbidden");
  const { data, error } = await admin
    .from("test_questions")
    .select("id, test_id, question, option_a, option_b, option_c, option_d, correct_answer, created_at")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as {
    id: string;
    test_id: string;
    question: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_answer: string;
    created_at: string;
  }[];
}
