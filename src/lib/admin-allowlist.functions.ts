import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listAllowlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin, loadAllowlist } = await import("./admin-allowlist.server");
    await assertAdmin(context.supabase, context.userId);
    return loadAllowlist();
  });

export const addAllowlistEmails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { emails: string[] }) =>
    z.object({ emails: z.array(z.string().trim().email().max(255)).min(1).max(50) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin, insertEmails } = await import("./admin-allowlist.server");
    await assertAdmin(context.supabase, context.userId);
    return insertEmails(data.emails);
  });

export const removeAllowlistEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { email: string }) =>
    z.object({ email: z.string().trim().email().max(255) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin, deleteEmail } = await import("./admin-allowlist.server");
    await assertAdmin(context.supabase, context.userId);
    return deleteEmail(data.email);
  });

export const promoteAllowlistedUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { email: string }) =>
    z.object({ email: z.string().trim().email().max(255) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin, promoteByEmail } = await import("./admin-allowlist.server");
    await assertAdmin(context.supabase, context.userId);
    return promoteByEmail(data.email);
  });

export const adminBootstrapState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { bootstrapState } = await import("./admin-allowlist.server");
    return bootstrapState(context.userId);
  });

export const claimFirstAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { claimBootstrapAdmin } = await import("./admin-allowlist.server");
    return claimBootstrapAdmin(context.userId);
  });
