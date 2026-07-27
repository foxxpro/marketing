import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";

export function AppTopbar() {
  const t = useTranslations("app");

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
      <span className="font-semibold">{t("name")}</span>
      <LocaleSwitcher />
    </header>
  );
}
