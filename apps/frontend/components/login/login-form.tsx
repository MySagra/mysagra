"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeOffIcon, LoaderIcon } from "lucide-react";
import { login } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/client";

export function LoginForm({ expired, callbackUrl }: { expired: boolean; callbackUrl: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(expired ? t.login.sessionExpired : null);
  const [show, setShow] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const username = String(fd.get("username") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    setError(null);
    startTransition(async () => {
      const r = await login(username, password);
      if (r.ok) {
        router.replace(callbackUrl);
        router.refresh();
        return;
      }
      setError(
        r.error === "role_not_allowed"
          ? t.login.roleNotAllowed
          : r.error === "unreachable"
            ? t.login.unreachable
            : t.login.invalidCredentials
      );
    });
  }

  return (
    // One card: the way in on the left, the sagra on the right (from md up)
    <div className="grid w-full max-w-[24rem] overflow-hidden rounded-xl border border-border bg-card shadow-sm md:max-w-4xl md:grid-cols-2">
      <div className="relative hidden md:order-last md:block">
        <Image
          src="/login.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 768px) 28rem, 0px"
          className="object-cover object-[50%_65%] select-none"
        />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col justify-center px-6 py-9 sm:px-10 md:min-h-[36rem] md:py-12" noValidate>
        <div className="mb-8 flex flex-col items-center text-center">
          <Image src="/logo-amministratore.svg" alt="" width={96} height={81} priority className="mb-5 h-20 w-auto select-none" />
          <h1 className="text-2xl">MyAmministratore</h1>
          <p className="mt-1.5 text-sm text-balance text-muted-foreground">{t.login.subtitle}</p>
        </div>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="username">{t.login.username}</Label>
            <Input id="username" name="username" autoComplete="username" autoCapitalize="none" required autoFocus />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="password">{t.login.password}</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-muted-foreground hover:text-foreground"
                aria-label={show ? t.login.hidePassword : t.login.showPassword}
              >
                {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        <p role="alert" aria-live="polite" className="mt-4 min-h-5 text-sm text-danger">
          {error}
        </p>

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={pending}>
          {pending && <LoaderIcon className="animate-spin" />}
          {pending ? t.login.submitting : t.login.submit}
        </Button>
      </form>
    </div>
  );
}
