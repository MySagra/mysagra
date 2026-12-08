import type { Metadata } from "next";
import { getMySessions } from "@/actions/access";
import { AccountView } from "@/components/manage/account/account-view";
import { getBackendSessionId, getSessionUser } from "@/lib/auth";
import { settle } from "@/lib/settle";
import type { BackendSession } from "@/lib/types";

export const metadata: Metadata = { title: "Il mio account" };

/** Sessions still valid, this device first, then newest. */
function openSessions(list: BackendSession[], currentId: string | undefined) {
  const now = Date.now();
  return list
    .filter((s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now)
    .sort((a, b) => (a.sessionId === currentId ? -1 : b.sessionId === currentId ? 1 : b.createdAt.localeCompare(a.createdAt)));
}

export default async function AccountPage() {
  const [sessions, me, currentId] = await Promise.all([settle(getMySessions()), getSessionUser(), getBackendSessionId()]);
  const open = sessions.ok ? openSessions(sessions.value, currentId) : [];
  return <AccountView userId={me?.userId ?? ""} sessions={open} currentId={currentId ?? null} sessionsFailed={!sessions.ok} />;
}
