import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getTestSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { moduleId: string }) => z.object({ moduleId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { buildTestSession } = await import("./lms.server");
    return buildTestSession(context.userId, data.moduleId);
  });

export const submitTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { moduleId: string; answers: Record<string, string> }) =>
    z
      .object({
        moduleId: z.string().uuid(),
        answers: z.record(z.string().uuid(), z.enum(["A", "B", "C", "D"])),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { gradeAttempt } = await import("./lms.server");
    return gradeAttempt(context.userId, data.moduleId, data.answers);
  });

export const markLessonComplete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { lessonId: string }) => z.object({ lessonId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { completeLesson } = await import("./lms.server");
    return completeLesson(context.userId, data.lessonId);
  });

export const deleteEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { employeeId: string }) => z.object({ employeeId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { removeEmployee } = await import("./lms.server");
    return removeEmployee(context.userId, data.employeeId);
  });

export const checkLoginLock = createServerFn({ method: "POST" })
  .inputValidator((data: { email: string }) =>
    z.object({ email: z.string().trim().email().max(255) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { loginLockStatus } = await import("./lms.server");
    return loginLockStatus(data.email);
  });

export const reportFailedLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { email: string }) =>
    z.object({ email: z.string().trim().email().max(255) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { registerFailedLogin } = await import("./lms.server");
    return registerFailedLogin(data.email);
  });

export const reportSuccessfulLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { clearFailedLogins } = await import("./lms.server");
    return clearFailedLogins(context.userId);
  });

export const getAdminTestQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listTestQuestionsForAdmin } = await import("./lms.server");
    return listTestQuestionsForAdmin(context.userId);
  });
