"use client";

import { useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  GithubIcon,
  LifeBuoyIcon,
  LogOutIcon,
  UserRoundIcon,
} from "lucide-react";
import { logout } from "@/actions/auth";
import { Avatar } from "@/components/common/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n/client";
import { useSagra } from "./sagra-context";

export function UserMenu() {
  const { t } = useI18n();
  const { user } = useSagra();
  const [, start] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="shrink-0 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={user.username}
      >
        <Avatar name={user.username} size="lg" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
          <span className="truncate text-sm font-semibold text-foreground">{user.username}</span>
          <span className="text-xs font-normal text-muted-foreground">{t.roles[user.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/manage/account">
            <UserRoundIcon />
            {t.shell.sessions}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a
            href="https://mysagra.com/#professional-services"
            target="_blank"
            rel="noreferrer"
          >
            <LifeBuoyIcon />
            {t.shell.support}
            <ArrowUpRightIcon className="ml-auto text-muted-foreground" />
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="https://github.com/MySagra" target="_blank" rel="noreferrer">
            <GithubIcon />
            GitHub
            <ArrowUpRightIcon className="ml-auto text-muted-foreground" />
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => start(() => logout())}>
          <LogOutIcon />
          {t.shell.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
