"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CompanyTotals } from "@/domain/companies/entities/company";
import { formatMoney, formatNumber, localizedName } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Row {
  id: string;
  nameAr: string;
  nameEn: string;
  totals: CompanyTotals;
}

export function DashboardView({ rows }: { rows: Row[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();

  const companyCount = rows.length;
  const campaignCount = rows.reduce((s, r) => s + r.totals.campaignCount, 0);
  const totalRevenue = rows.reduce((s, r) => s + r.totals.totalRevenue, 0);
  const totalProfit = rows.reduce((s, r) => s + r.totals.profit, 0);
  const annualRevenue = rows.reduce((s, r) => s + r.totals.annualRevenue, 0);

  const chartData = [...rows]
    .sort((a, b) => b.totals.totalRevenue - a.totals.totalRevenue)
    .slice(0, 8)
    .map((r) => ({
      name: localizedName(r, locale),
      revenue: r.totals.totalRevenue,
    }));

  const kpis = [
    { label: t("companies"), value: formatNumber(companyCount, locale) },
    { label: t("campaigns"), value: formatNumber(campaignCount, locale) },
    { label: t("totalRevenue"), value: formatMoney(totalRevenue, locale) },
    { label: t("totalProfit"), value: formatMoney(totalProfit, locale) },
    { label: t("annualRevenue"), value: formatMoney(annualRevenue, locale) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {kpi.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-semibold">{kpi.value}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("revenueByCompany")}</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t("noData")}
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => formatMoney(Number(value), locale)}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="var(--primary)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
