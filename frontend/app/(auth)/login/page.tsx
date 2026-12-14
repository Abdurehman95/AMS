import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginCard } from "@/features/authentication/components/login-card";
import { LoginCanvas } from "@/features/authentication/components/login-canvas";
import { getDefaultDashboardRoute } from "@/features/authentication/utils/roles";
import { getKeycloakOidcConfig } from "@/services/auth-service";
import { getServerSession } from "@/services/auth-service/session";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    loggedOut?: string;
  }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  await connection();
  const params = await searchParams;
  const oidc = getKeycloakOidcConfig();

  if (!params.error) {
    const session = await getServerSession();
    if (session) {
      const target =
        getDefaultDashboardRoute(session.user.roles) ??
        "/unauthorized?reason=no_role";
      redirect(target);
    }
  }

  return (
    <LoginCard
      realm={oidc.realm}
      clientId={oidc.clientId}
      issuer={oidc.issuer}
      callbackUrl={params.callbackUrl}
      errorCode={params.error}
      loggedOut={params.loggedOut === "1"}
    />
  );
}

function LoginSkeleton() {
  return (
    <LoginCanvas>
      <div className="w-full max-w-[420px] rounded-2xl border border-blue-100/90 bg-[#EDF3FF]/95 px-6 py-8 shadow-[0_20px_50px_rgba(15,35,95,0.16)] sm:px-9 sm:py-10">
        <div className="mx-auto h-7 w-48 animate-pulse rounded bg-slate-300/60" />
        <div className="mt-6 space-y-4">
          <div className="h-10 animate-pulse rounded-md bg-white/80" />
          <div className="h-10 animate-pulse rounded-md bg-white/80" />
          <div className="h-11 animate-pulse rounded-full bg-[#193B94]/40" />
        </div>
      </div>
    </LoginCanvas>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
