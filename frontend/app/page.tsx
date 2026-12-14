import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROLE_DASHBOARD_ROUTES, ROLE_LABELS } from "@/shared/constants/roles";

export default function HomePage() {
  const roleEntries = Object.entries(ROLE_DASHBOARD_ROUTES);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center gap-8 px-6 py-12">
      <div className="space-y-3">
        <Badge variant="outline">P0 Foundation Ready</Badge>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Asset-ERP — Fixed Asset &amp; Workshop Management
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Next.js App Router frontend foundation configured for the Spring Cloud
          Gateway and Keycloak OIDC backend.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Sign In via Keycloak (P2)
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Prepared Role Workspaces</CardTitle>
          <CardDescription>
            Minimal P0 route placeholders matching the seven backend application
            roles.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {roleEntries.map(([role, path]) => (
            <Link
              key={role}
              href={path}
              className="flex flex-col rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <span className="text-sm font-medium">
                {ROLE_LABELS[role as keyof typeof ROLE_LABELS]}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {path}
              </span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
