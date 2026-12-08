import type { Metadata } from "next";
import { getApiKeys, getRoles, getUsers } from "@/actions/access";
import { LoadError } from "@/components/common/load-error";
import { AccessManager } from "@/components/manage/access/access-manager";
import { getSessionUser } from "@/lib/auth";
import { settle } from "@/lib/settle";

export const metadata: Metadata = { title: "Accessi" };

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const sp = await searchParams;
  const [users, roles, keys, me] = await Promise.all([settle(getUsers()), settle(getRoles()), settle(getApiKeys()), getSessionUser()]);
  if (!users.ok && !keys.ok) return <LoadError />;
  return (
    <AccessManager
      tab={sp.tab === "keys" ? "keys" : "users"}
      selected={sp.id ?? null}
      meId={me?.userId ?? ""}
      users={users.ok ? [...users.value].sort((a, b) => a.username.localeCompare(b.username)) : []}
      roles={roles.ok ? roles.value.filter((r) => r.name !== "guest") : []}
      keys={keys.ok ? [...keys.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []}
    />
  );
}
