import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { fetchMe } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/employee")({
  beforeLoad: async () => {
    const me = await fetchMe();
    if (!me) throw redirect({ to: "/login" });
    if (me.isAdmin) throw redirect({ to: "/admin/dashboard" });
    if (me.status === "pending") throw redirect({ to: "/waiting-approval" });
    if (me.status === "blocked") throw redirect({ to: "/access-denied" });
    return { me };
  },
  component: () => <Outlet />,
});
