"use client";

import { useTranslations } from "next-intl";
import {
  Building2,
  CalendarDays,
  LayoutDashboard,
  Layers,
  Megaphone,
  Package,
  Settings,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function AppSidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const items = [
    {
      href: "/dashboard" as const,
      label: t("dashboard"),
      icon: LayoutDashboard,
      disabled: false,
    },
    {
      href: "/companies" as const,
      label: t("companies"),
      icon: Building2,
      disabled: false,
    },
    {
      href: "/campaigns" as const,
      label: t("campaigns"),
      icon: Megaphone,
      disabled: false,
    },
    {
      href: "/calendar" as const,
      label: t("campaignCalendar"),
      icon: CalendarDays,
      disabled: false,
    },
    {
      href: "/marketing-packages" as const,
      label: t("packageTemplates"),
      icon: Package,
      disabled: false,
    },
    {
      href: "/marketing-packages/catalog" as const,
      label: t("masterAssetsCatalog"),
      icon: Layers,
      disabled: false,
    },
    {
      href: "/settings" as const,
      label: t("settings"),
      icon: Settings,
      disabled: false,
    },
  ];

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-e bg-sidebar text-sidebar-foreground">
      <nav className="flex flex-1 flex-col gap-1 p-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          if (item.disabled) {
            return (
              <span
                key={item.href}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground/50 cursor-not-allowed"
              >
                <Icon className="size-4" />
                {item.label}
              </span>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                active && "bg-accent text-accent-foreground font-medium"
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
