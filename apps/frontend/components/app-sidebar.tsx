"use client"

import * as React from "react"
import Link from "next/link"

import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  UtensilsCrossedIcon,
  ClipboardListIcon,
  PrinterIcon,
  SettingsIcon,
  Coins,
  HomeIcon,
  LifeBuoyIcon,
  Github,
  ImageIcon,
  BarChart3,
  UtensilsIcon,
  MonitorIcon,
  TicketPercentIcon,
} from "lucide-react"
import { useLocale } from "@/contexts/locale-context"

type AppRole = "admin" | "maintainer" | "operator" | null

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: { name: string; email: string; avatar: string }
  userRole: AppRole
}

export function AppSidebar({ user, userRole, ...props }: AppSidebarProps) {
  const { t } = useLocale()

  const isAdmin = userRole === "admin"
  const isMaintainer = userRole === "maintainer"
  const isOperator = userRole === "operator"

  const navItems = {
    home: [
      {
        title: t.nav.home,
        url: "/dashboard",
        icon: HomeIcon,
      },
      ...(isAdmin || isMaintainer
        ? [{
            title: t.nav.analytics,
            url: "/dashboard/analytics",
            icon: BarChart3,
          }]
        : []),
    ],
    cucina: [
      {
        title: t.nav.menu,
        url: "/dashboard/menu",
        icon: UtensilsCrossedIcon,
      },
    ],
    ordini: [
      ...(isAdmin || isMaintainer
        ? [{
            title: t.nav.orders,
            url: "/dashboard/orders",
            icon: ClipboardListIcon,
          }]
        : []),
      ...(isAdmin
        ? [{ title: t.nav.discounts, url: "/dashboard/discounts", icon: TicketPercentIcon }]
        : []),
    ],
    // banners and order instructions in one place
    customerApp: [
      ...(isAdmin || isMaintainer
        ? [{ title: t.nav.bannersAndInstructions, url: "/dashboard/customer-app", icon: ImageIcon }]
        : []),
    ],
    gestione: [
      ...(isAdmin || isMaintainer || isOperator
        ? [{ title: t.nav.stations, url: "/dashboard/stations", icon: UtensilsIcon }]
        : []),
      {
        title: t.nav.cashRegisters,
        url: "/dashboard/cash-registers",
        icon: Coins,
      },
      {
        title: t.nav.printers,
        url: "/dashboard/printers",
        icon: PrinterIcon,
      },
      {
        title: t.nav.displays,
        url: "/dashboard/displays",
        icon: MonitorIcon,
      },
      // sagra settings, users and API keys in one place
      ...(isAdmin
        ? [{ title: t.nav.settings, url: "/dashboard/settings", icon: SettingsIcon }]
        : []),
    ],
    navSecondary: [
      {
        title: t.nav.support,
        url: "https://mysagra.com/#professional-services",
        icon: LifeBuoyIcon,
      },
      {
        title: "GitHub",
        url: "https://github.com/MySagra",
        icon: Github,
      },
    ],
  }

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-16 items-center justify-center rounded-lg overflow-hidden">
                  <img src="/logo-amministratore.svg" alt="MyAmministratore Logo" className="object-contain p-2 w-full h-full" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-bold text-2xl">MySagra</span>
                  <span className="truncate text-xs">MyAmministratore</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems.home} />
        <NavMain items={navItems.cucina} label={t.nav.kitchen} />
        {navItems.ordini.length > 0 && (
          <div className="my-2">
            <NavMain items={navItems.ordini} />
          </div>
        )}
        {navItems.customerApp.length > 0 && (
          <NavMain items={navItems.customerApp} label={t.nav.customerApp} />
        )}
        <NavMain items={navItems.gestione} label={t.nav.management} />
        <NavSecondary items={navItems.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} role={userRole} />
      </SidebarFooter>
    </Sidebar>
  )
}
