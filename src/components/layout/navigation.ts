import { BarChart3, ClipboardList, FileText, Home, Layers, PlayCircle, Settings, ShieldCheck, Target, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  future?: boolean;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: "Overview", href: "/overview", icon: Home },
  { label: "My Work", href: "/my-work", icon: ClipboardList },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Learning", href: "/learning", icon: PlayCircle },
  { label: "Compliance", href: "/compliance", icon: ShieldCheck },
  { label: "Performance", href: "/performance", icon: BarChart3 },
  { label: "KPIs", href: "/kpis", icon: Target },
  { label: "Generate", href: "/generate", icon: Layers, future: true },
];

export const SECONDARY_NAV: NavItem[] = [{ label: "Settings", href: "/settings", icon: Settings }];

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
