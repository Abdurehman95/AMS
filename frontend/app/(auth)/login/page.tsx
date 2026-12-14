import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getKeycloakOidcConfig } from "@/services/auth-service";

export default function LoginPage() {
  const oidc = getKeycloakOidcConfig();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-6 py-12">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <Badge variant="outline">Keycloak OIDC PKCE</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              /login
            </span>
          </div>
          <CardTitle className="text-2xl">Asset-ERP Sign In</CardTitle>
          <CardDescription>
            Authentication placeholder prepared for P2 Keycloak Authorization
            Code + PKCE (`S256`) integration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="rounded-lg border bg-muted/40 p-3 font-mono text-xs">
            <div>Realm: {oidc.realm}</div>
            <div>Client: {oidc.clientId}</div>
          </div>
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-lg border px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            Back to Home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

