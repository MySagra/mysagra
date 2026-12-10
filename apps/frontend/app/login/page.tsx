import type { Metadata } from "next";
import { LoginForm } from "@/components/login/login-form";
import { PrefsBar } from "@/components/shell/prefs-bar";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; callbackUrl?: string }> }) {
  const { reason, callbackUrl } = await searchParams;
  const safeCallback = callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/";
  return (
    <main className="grid min-h-svh grid-rows-[1fr_auto] bg-background">
      <div className="flex items-center justify-center px-5 py-10 sm:px-8">
        <LoginForm expired={reason === "expired"} callbackUrl={safeCallback} />
      </div>
      <PrefsBar />
    </main>
  );
}
