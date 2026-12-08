import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { PrefsBar } from "@/components/shell/prefs-bar";
import { Button } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "404" };

/** Any address the panel doesn't know. Same frame as the login: brand, one card, the way back. */
export default async function NotFound() {
  const { t } = await getI18n();
  const n = t.notFound;
  return (
    <main className="grid min-h-svh grid-rows-[1fr_auto] bg-background">
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[26rem]">
          <Link href="/" className="mb-8 flex w-fit items-center gap-3 rounded-sm">
            <Image src="/logo-amministratore.svg" alt="" width={44} height={37} priority />
            <span className="font-heading text-lg leading-tight font-bold tracking-tight">MyAmministratore</span>
          </Link>

          <div className="rounded-lg border border-border bg-card p-6">
            <p aria-hidden className="font-heading text-6xl leading-none font-bold tracking-tight tabular text-yellow">
              404
            </p>
            <h1 className="mt-4 text-2xl">{n.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{n.body}</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Button asChild>
                <Link href="/live">
                  {n.live}
                  <ArrowRightIcon />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/manage">{n.manage}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
      <PrefsBar />
    </main>
  );
}
