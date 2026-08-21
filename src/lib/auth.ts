import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AccountStatus } from "./lms";

export type Me = {
  userId: string;
  email: string;
  fullName: string;
  status: AccountStatus;
  isAdmin: boolean;
} | null;

export async function fetchMe(): Promise<Me> {
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("full_name, email, status").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ]);

  return {
    userId: user.id,
    email: profile?.email ?? user.email ?? "",
    fullName: profile?.full_name ?? "",
    status: (profile?.status as AccountStatus) ?? "pending",
    isAdmin: (roles ?? []).some((r) => r.role === "admin"),
  };
}

export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: fetchMe,
  staleTime: 30_000,
});

export function homePathFor(me: Me) {
  if (!me) return "/login";
  if (me.isAdmin) return "/admin/dashboard";
  if (me.status === "pending") return "/waiting-approval";
  if (me.status === "blocked") return "/access-denied";
  return "/employee/dashboard";
}

export async function touchLastActive(userId: string) {
  await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
}
