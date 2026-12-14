import Link from "next/link";
import { Building2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { ThemeToggle } from "@/shared/components/ui/theme-toggle";
import { ROLE_DASHBOARD_ROUTES, ROLE_LABELS } from "@/shared/constants/roles";

export default function HomePage() {
  const roleEntries = Object.entries(ROLE_DASHBOARD_ROUTES);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-(--header-height) items-center justify-between border-b bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="size-4" aria-hidden="true" />
          </span>
          <span>Asset-ERP</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className={buttonVariants({ size: "sm" })}>
            Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-(--page-max-width) flex-1 flex-col justify-center gap-8 px-4 py-10 sm:px-6 lg:px-8">
        <section className="space-y-3">
          <Badge variant="outline">Keycloak OIDC &amp; RBAC Enabled</Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Asset-ERP — Fixed Asset &amp; Workshop Management
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            Enterprise frontend built with Next.js App Router, Tailwind CSS v4,
            shadcn/ui, and Keycloak Authorization Code + PKCE (S256)
            authentication with role-based workspaces.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/login" className={buttonVariants()}>
              Sign In via Keycloak
            </Link>
            <Link
              href="/post-login"
              className={buttonVariants({ variant: "outline" })}
            >
              Open My Workspace
            </Link>
          </div>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Role Workspaces</CardTitle>
            <CardDescription>
              Seven role-based dashboard routes sharing the centralized P1
              Application Shell.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveCardGrid columns={3}>
              {roleEntries.map(([role, path]) => (
                <Link
                  key={role}
                  href={path}
                  className="flex flex-col rounded-lg border bg-surface p-3.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="text-sm font-medium">
                    {ROLE_LABELS[role as keyof typeof ROLE_LABELS]}
                  </span>
                  <span className="mt-1 font-mono text-xs text-muted-foreground">
                    {path}
                  </span>
                </Link>
              ))}
            </ResponsiveCardGrid>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
