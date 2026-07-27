import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/calendar-app", locale: locale as (typeof routing.locales)[number] });
}
