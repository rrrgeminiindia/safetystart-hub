import type { SupabaseClient } from "@supabase/supabase-js";

type Admin = SupabaseClient<any, "public", any>;

async function getAdmin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Admin;
}

/** Verifies the caller is an admin, using the caller's own RLS-scoped client. */
export async function assertAdmin(callerClient: SupabaseClient<any, any, any>, userId: string) {
  const { data } = await callerClient.from("user_roles").select("role").eq("user_id", userId);
  const isAdmin = (data ?? []).some((r: { role: string }) => r.role === "admin");
  if (!isAdmin) throw new Error("Admins only.");
}

export type AllowlistRow = {
  email: string;
  createdAt: string;
  accountState: "not_signed_up" | "unverified" | "promoted" | "signed_up";
  userId: string | null;
};

export async function loadAllowlist(): Promise<AllowlistRow[]> {
  const admin = await getAdmin();
  const { data: rows } = await admin
    .from("admin_allowlist")
    .select("email, created_at")
    .order("created_at", { ascending: true });

  const list = rows ?? [];
  if (list.length === 0) return [];

  const emails = list.map((r: { email: string }) => r.email.toLowerCase());
  const { data: profiles } = await admin.from("profiles").select("id, email").in("email", emails);
  const profileByEmail = new Map<string, { id: string; email: string }>(
    (profiles ?? []).map((p: { id: string; email: string }) => [p.email.toLowerCase(), p]),
  );

  const ids = (profiles ?? []).map((p: { id: string }) => p.id);
  const adminIds = new Set<string>();
  if (ids.length > 0) {
    const { data: roles } = await admin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", ids)
      .eq("role", "admin");
    for (const r of roles ?? []) adminIds.add((r as { user_id: string }).user_id);
  }

  return list.map((row: { email: string; created_at: string }) => {
    const profile = profileByEmail.get(row.email.toLowerCase());
    let accountState: AllowlistRow["accountState"] = "not_signed_up";
    if (profile) accountState = adminIds.has(profile.id) ? "promoted" : "signed_up";
    return {
      email: row.email,
      createdAt: row.created_at,
      accountState,
      userId: profile?.id ?? null,
    };
  });
}

export async function insertEmails(emails: string[]) {
  const admin = await getAdmin();
  const normalized = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()))).filter(Boolean);

  const { data: existing } = await admin
    .from("admin_allowlist")
    .select("email")
    .in("email", normalized);
  const have = new Set((existing ?? []).map((r: { email: string }) => r.email.toLowerCase()));
  const toInsert = normalized.filter((e) => !have.has(e));

  if (toInsert.length > 0) {
    const { error } = await admin.from("admin_allowlist").insert(toInsert.map((email) => ({ email })));
    if (error) throw new Error(error.message);
  }

  // Promote anyone who already signed up and verified their email.
  let promoted = 0;
  for (const email of toInsert) {
    const result = await promoteByEmail(email, { silent: true });
    if (result.promoted) promoted += 1;
  }

  return { added: toInsert.length, skipped: normalized.length - toInsert.length, promoted };
}

export async function deleteEmail(email: string) {
  const admin = await getAdmin();
  const { error } = await admin.from("admin_allowlist").delete().eq("email", email.trim().toLowerCase());
  if (error) throw new Error(error.message);
  return { ok: true };
}

async function grantAdmin(admin: Admin, userId: string) {
  await admin.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
  await admin.from("profiles").update({ status: "active" }).eq("id", userId);
}

export async function promoteByEmail(email: string, opts?: { silent?: boolean }) {
  const admin = await getAdmin();
  const normalized = email.trim().toLowerCase();

  const { data: allow } = await admin
    .from("admin_allowlist")
    .select("email")
    .eq("email", normalized)
    .maybeSingle();
  if (!allow) throw new Error("That email is not on the allowlist.");

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", normalized)
    .maybeSingle();
  if (!profile) {
    if (opts?.silent) return { promoted: false, reason: "not_signed_up" as const };
    throw new Error("No account exists for that email yet. They'll be promoted when they sign up and verify.");
  }

  await grantAdmin(admin, profile.id);
  return { promoted: true, reason: "ok" as const };
}

export async function bootstrapState(userId: string) {
  const admin = await getAdmin();
  const { count } = await admin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  const { data: profile } = await admin
    .from("profiles")
    .select("email")
    .eq("id", userId)
    .maybeSingle();

  return {
    hasAdmin: (count ?? 0) > 0,
    email: profile?.email ?? "",
  };
}

export async function claimBootstrapAdmin(userId: string) {
  const admin = await getAdmin();

  const { count } = await admin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if ((count ?? 0) > 0) throw new Error("An administrator already exists. Ask them to add you to the allowlist.");

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(userId);
  const user = userData?.user;
  if (userError || !user) throw new Error("Could not verify your account.");
  if (!user.email_confirmed_at) throw new Error("Confirm your email address first, then try again.");
  const email = (user.email ?? "").toLowerCase();
  if (!email) throw new Error("Your account has no email address.");

  await admin.from("admin_allowlist").upsert({ email }, { onConflict: "email" });
  await grantAdmin(admin, userId);

  return { ok: true, email };
}
