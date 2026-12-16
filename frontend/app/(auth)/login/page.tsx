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
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-100 bg-white px-7 py-8 shadow-[0_24px_60px_rgba(10,36,99,0.18)] sm:px-9 sm:py-10">
        <div className="mx-auto size-10 animate-pulse rounded-full bg-blue-100" />
        <div className="mx-auto mt-3 h-7 w-32 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 space-y-4">
          <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-11 animate-pulse rounded-full bg-[#0A4AD8]/40" />
          <div className="h-11 animate-pulse rounded-full bg-slate-100" />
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
