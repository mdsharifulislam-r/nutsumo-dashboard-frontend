import type { ComponentType } from "react";
import type { StaffSection } from "@/redux/features/staff/staffApi";
import {
  Award,
  BadgeCheck,
  Briefcase,
  LifeBuoy,
  MessagesSquare,
  Landmark,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Gift,
  Layers,
  LayoutDashboard,
  Receipt,
  Repeat,
  Star,
  Wallet,
  Users,
  Wrench,
} from "lucide-react";

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  badgeKey?: "pendingVerifications" | "unreadMessages";
  /** Other paths that belong to this item (old links), e.g. /artisans for Workers. */
  aliases?: string[];
  /**
   * Staff permission needed to see the item: a section key, "full" for
   * full-access admins only, or undefined for everyone (Overview).
   */
  section?: StaffSection | "full";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Desk",
    items: [
      { key: "overview", label: "Overview", path: "/", icon: LayoutDashboard },
      { key: "jobs", label: "Jobs", path: "/jobs", icon: Briefcase, section: "jobs" },
      { key: "bookings", label: "Bookings", path: "/bookings", icon: Receipt, section: "bookings" },
      { key: "recurring", label: "Recurring plans", path: "/recurring", icon: Repeat, section: "bookings" },
      { key: "payouts", label: "Payouts", path: "/payouts", icon: Wallet, section: "payouts" },
      { key: "finance", label: "Finance", path: "/finance", icon: Landmark, section: "finance" },
      { key: "messages", label: "Messages", path: "/messages", icon: MessagesSquare, badgeKey: "unreadMessages", section: "support" },
      { key: "support", label: "Support cases", path: "/support", icon: LifeBuoy, section: "support" },
    ],
  },
  {
    label: "People",
    items: [
      { key: "users", label: "People", path: "/users", icon: Users, section: "people" },
      {
        key: "artisans",
        label: "Workers",
        path: "/workers",
        aliases: ["/artisans"],
        icon: BadgeCheck,
        badgeKey: "pendingVerifications",
        section: "people",
      },
      { key: "contactBlocks", label: "Blocked contact", path: "/contact-blocks", icon: ShieldAlert, section: "people" },
      { key: "referrals", label: "Referrals", path: "/referrals", icon: Gift, section: "growth" },
      { key: "rewards", label: "Nutsumo Rewards", path: "/rewards", icon: Award, section: "growth" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { key: "categories", label: "Categories", path: "/categories", icon: Layers, section: "catalog" },
      { key: "offerings", label: "Custom services", path: "/offerings", icon: Wrench, section: "catalog" },
      { key: "reviews", label: "Reviews", path: "/reviews", icon: Star, section: "catalog" },
    ],
  },
  {
    label: "Platform",
    items: [
      { key: "settings", label: "Fees & rewards", path: "/settings", icon: Settings, section: "settings" },
      { key: "staff", label: "Staff", path: "/staff", icon: ShieldCheck, section: "full" },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

const matchesPath = (pathname: string, path: string) =>
  path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

/** The nav item a URL belongs to (aliases included), or undefined. */
export function navItemForPath(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((item) =>
    [item.path, ...(item.aliases ?? [])].some((path) => matchesPath(pathname, path)),
  );
}

export function isNavItemActive(item: NavItem, pathname: string) {
  return [item.path, ...(item.aliases ?? [])].some((path) => matchesPath(pathname, path));
}

export const PAGE_TITLES: Record<string, string> = {
  "/": "Overview",
  "/jobs": "Jobs",
  "/bookings": "Bookings",
  "/recurring": "Recurring plans",
  "/payouts": "Payouts",
  "/users": "People",
  "/workers": "Workers",
  "/artisans": "Workers",
  "/categories": "Categories",
  "/offerings": "Custom services",
  "/reviews": "Reviews",
  "/referrals": "Referrals",
  "/rewards": "Nutsumo Rewards",
  "/finance": "Finance",
  "/messages": "Messages",
  "/support": "Support cases",
  "/settings": "Fees & rewards",
  "/staff": "Staff",
  "/contact-blocks": "Blocked contact",
};

export function titleForPath(pathname: string) {
  if (pathname.startsWith("/users/")) return "Person";
  if (pathname.startsWith("/workers/") || pathname.startsWith("/artisans/")) return "Worker";
  if (pathname.startsWith("/categories/")) return "Category";
  const match = Object.keys(PAGE_TITLES)
    .filter((path) => path !== "/")
    .find((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (match) return PAGE_TITLES[match];
  return pathname === "/" ? "Overview" : "Nutsumo";
}
