import {
  BarChart3Icon,
  LayoutDashboardIcon,
  ReceiptTextIcon,
  MonitorSmartphoneIcon,
  PrinterIcon,
  SettingsIcon,
  SmartphoneIcon,
  TicketPercentIcon,
  UsersIcon,
  UtensilsCrossedIcon,
  type LucideIcon,
} from "lucide-react";
import type { Dict } from "@/lib/i18n";
import type { AppRole } from "@/lib/types";

export interface NavItem {
  href: string;
  label: (t: Dict) => string;
  icon: LucideIcon;
  roles: AppRole[];
  group: "activity" | "prepare" | "configure";
}

const ALL: AppRole[] = ["admin", "maintainer", "operator"];
const EDITORS: AppRole[] = ["admin", "maintainer"];
const ADMINS: AppRole[] = ["admin"];

export const MANAGE_NAV: NavItem[] = [
  { href: "/manage", label: (t) => t.nav.overview, icon: LayoutDashboardIcon, roles: ALL, group: "activity" },
  { href: "/manage/orders", label: (t) => t.nav.orders, icon: ReceiptTextIcon, roles: ALL, group: "activity" },
  { href: "/manage/reports", label: (t) => t.nav.reports, icon: BarChart3Icon, roles: EDITORS, group: "activity" },
  { href: "/manage/menu", label: (t) => t.nav.menu, icon: UtensilsCrossedIcon, roles: ALL, group: "prepare" },
  { href: "/manage/kitchen", label: (t) => t.nav.kitchen, icon: PrinterIcon, roles: ALL, group: "prepare" },
  { href: "/manage/registers", label: (t) => t.nav.registers, icon: MonitorSmartphoneIcon, roles: ALL, group: "prepare" },
  { href: "/manage/customer-app", label: (t) => t.nav.customerApp, icon: SmartphoneIcon, roles: EDITORS, group: "prepare" },
  { href: "/manage/promotions", label: (t) => t.nav.promotions, icon: TicketPercentIcon, roles: ADMINS, group: "prepare" },
  { href: "/manage/settings", label: (t) => t.nav.settings, icon: SettingsIcon, roles: EDITORS, group: "configure" },
  { href: "/manage/access", label: (t) => t.nav.access, icon: UsersIcon, roles: ADMINS, group: "configure" },
];

export function navFor(role: AppRole) {
  return MANAGE_NAV.filter((i) => i.roles.includes(role));
}

export function isActive(pathname: string, href: string) {
  return href === "/manage" ? pathname === "/manage" : pathname === href || pathname.startsWith(href + "/");
}
