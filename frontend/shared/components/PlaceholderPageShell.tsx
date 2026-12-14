import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface PlaceholderPageShellProps {
  title: string;
  role: string;
  route: string;
  description: string;
}

export function PlaceholderPageShell({
  title,
  role,
  route,
  description,
}: PlaceholderPageShellProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center gap-6 px-6 py-12">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="secondary">{role}</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {route}
            </span>
          </div>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
          <p className="text-sm text-muted-foreground">
            P0 foundation route placeholder. Authentication and module workflows
            will be implemented in P2+.
          </p>
          <div className="flex gap-2">
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Home
            </Link>
            <Link href="/login" className={buttonVariants({ size: "sm" })}>
              Login
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
