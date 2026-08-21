import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { fetchMe } from "@/lib/auth";
import { homePathFor } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const me = await fetchMe();
    if (!me) throw redirect({ to: "/login" });
    if (!me.isAdmin) throw redirect({ to: homePathFor(me) });
    return { me };
  },
  component: () => <Outlet />,
});
