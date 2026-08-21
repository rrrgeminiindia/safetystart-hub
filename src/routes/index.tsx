import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { CheckCircle2, ClipboardList, HardHat, PlayCircle } from "lucide-react";
import { meQueryOptions, homePathFor } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Safety LMS — Safety and Precautions Training" },
      {
        name: "description",
        content:
          "Sign in to complete the mandatory Safety and Precautions course, take module tests and track your training progress.",
      },
      { property: "og:title", content: "Safety LMS — Safety and Precautions Training" },
      {
        property: "og:description",
        content: "Mandatory employee safety training with module tests and progress tracking.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: me, isLoading } = useQuery(meQueryOptions);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && me) navigate({ to: homePathFor(me), replace: true });
  }, [isLoading, me, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <HardHat className="h-4 w-4" />
          </span>
          <span className="font-semibold">Safety LMS</span>
          <div className="ml-auto flex gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/signup">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Safety and Precautions training for every employee
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Watch the safety lessons, pass each module test with 75% or higher, and your completion is
          recorded automatically. New accounts are activated by an administrator.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/signup">Get started</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/login">I already have an account</Link>
          </Button>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-3">
          {[
            { icon: PlayCircle, title: "Watch lessons", body: "Short videos, notes and downloadable PDFs per lesson." },
            { icon: ClipboardList, title: "Pass the tests", body: "One test per module. 75% or higher is a pass." },
            { icon: CheckCircle2, title: "Track completion", body: "See your progress and stay ahead of the deadline." },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border bg-card p-5">
              <f.icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 font-medium text-foreground">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-4 py-6 text-sm text-muted-foreground">
          <Link to="/privacy-policy" className="hover:text-foreground">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
