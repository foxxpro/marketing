"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Building2,
  FileText,
  Rocket,
  CalendarCheck,
  CreditCard,
  Receipt,
  PieChart,
  Plus,
} from "lucide-react";
import { Company } from "@/domain/companies/entities/company";
import { formatMoney, formatNumber, localizedName } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface Company360Data {
  company: Company;
  financials: {
    totalNetRevenue: number;
    totalInternalCost: number;
    totalProfit: number;
    profitMargin: number;
    totalInvoiced: number;
    totalPaidCash: number;
    totalWhtWithheld: number;
    outstandingBalance: number;
    creditLimit: number;
    defaultWhtRate: number;
  };
  agreements: Array<{
    id: string;
    code: string;
    title: string;
    startDate: string;
    endDate: string;
    totalValue: number;
    status: string;
  }>;
  campaigns: Array<{
    id: string;
    code: string;
    nameAr: string;
    nameEn: string;
    status: string;
    startDate?: string;
    endDate?: string;
  }>;
  reservations: Array<{
    id: string;
    reservationNumber: string;
    assetName: string;
    allocationType: "exclusive" | "consumable" | "distributable";
    quantity: number;
    netSellingPrice: number;
    profit: number;
    status: string;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    issueDate: string;
    dueDate: string;
    netAmount: number;
    whtAmount: number;
    totalPayable: number;
    status: string;
  }>;
  payments: Array<{
    id: string;
    receiptNumber: string;
    paymentDate: string;
    paymentMethod: string;
    grossAmount: number;
    whtAmount: number;
    netReceived: number;
    whtCertificateRef?: string;
  }>;
}

export function Company360View({ data }: { data: Company360Data }) {
  const locale = useLocale();
  const t = useTranslations("companies");
  const tCommon = useTranslations("common");
  const [activeTab, setActiveTab] = useState("overview");

  const { company, financials } = data;

  return (
    <div className="flex flex-col gap-6">
      {/* 360° Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="size-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{localizedName(company, locale)}</h1>
              <Badge variant="outline" className="font-mono text-xs">
                {company.code}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {company.contactPerson || company.email || company.phone || "Company 360° Hub"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">
            <Plus className="size-4" />
            {t("newReservation") || "New Reservation"}
          </Button>
          <Button size="sm" variant="outline">
            <FileText className="size-4" />
            {t("newInvoice") || "New Invoice"}
          </Button>
        </div>
      </div>

      {/* 360° Key Metric Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              {t("netRevenue") || "Net Revenue"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {formatMoney(financials.totalNetRevenue, locale)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Margin: {(financials.profitMargin * 100).toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              {t("totalProfit") || "Total Profit"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {formatMoney(financials.totalProfit, locale)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Cost: {formatMoney(financials.totalInternalCost, locale)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              {t("totalInvoiced") || "Total Invoiced"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatMoney(financials.totalInvoiced, locale)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Paid: {formatMoney(financials.totalPaidCash, locale)}
            </p>
          </CardContent>
        </Card>

        <Card className={financials.outstandingBalance > 0 ? "border-amber-200 bg-amber-50/20" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              {t("outstandingBalance") || "Outstanding Balance"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${financials.outstandingBalance > 0 ? "text-amber-700" : "text-emerald-700"}`}>
              {formatMoney(financials.outstandingBalance, locale)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              WHT Deducted: {formatMoney(financials.totalWhtWithheld, locale)} ({financials.defaultWhtRate}%)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 360° Interactive Tab Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-wrap w-full justify-start border-b rounded-none h-auto p-1 bg-transparent gap-1">
          <TabsTrigger value="overview" className="flex items-center gap-1.5">
            <PieChart className="size-4" />
            {t("overview") || "Overview"}
          </TabsTrigger>
          <TabsTrigger value="agreements" className="flex items-center gap-1.5">
            <FileText className="size-4" />
            {t("agreements") || "Agreements"} ({data.agreements.length})
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="flex items-center gap-1.5">
            <Rocket className="size-4" />
            {t("campaigns") || "Campaigns"} ({data.campaigns.length})
          </TabsTrigger>
          <TabsTrigger value="reservations" className="flex items-center gap-1.5">
            <CalendarCheck className="size-4" />
            {t("reservations") || "Reservations"} ({data.reservations.length})
          </TabsTrigger>
          <TabsTrigger value="invoices" className="flex items-center gap-1.5">
            <Receipt className="size-4" />
            {t("invoices") || "Invoices"} ({data.invoices.length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="flex items-center gap-1.5">
            <CreditCard className="size-4" />
            {t("payments") || "Payments"} ({data.payments.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Overview */}
        <TabsContent value="overview" className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("companyInformation") || "Company Master Details"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">{t("code")}</span>
                  <span className="font-mono">{company.code}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">{t("taxNumber") || "Tax Reg Number"}</span>
                  <span>{company.notes || "—"}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">{t("creditLimit") || "Credit Limit"}</span>
                  <span className="font-semibold">{formatMoney(financials.creditLimit, locale)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">{t("whtRate") || "Egyptian WHT Rate"}</span>
                  <Badge variant="secondary">{financials.defaultWhtRate}%</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("financialSummary") || "Financial Balance Sheet"}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Gross Invoiced Total</span>
                  <span>{formatMoney(financials.totalInvoiced, locale)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Cash Payments Received</span>
                  <span className="text-emerald-600 font-medium">{formatMoney(financials.totalPaidCash, locale)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Egyptian WHT Certificates</span>
                  <span className="text-blue-600 font-medium">{formatMoney(financials.totalWhtWithheld, locale)}</span>
                </div>
                <div className="flex justify-between font-bold pt-2">
                  <span>Net Outstanding Payable</span>
                  <span className="text-amber-700">{formatMoney(financials.outstandingBalance, locale)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Agreements */}
        <TabsContent value="agreements" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{t("frameworkAgreements") || "Commercial Framework Agreements"}</CardTitle>
                <CardDescription>Optional credit terms and master contracts</CardDescription>
              </div>
              <Button size="sm">
                <Plus className="size-4" />
                {t("newAgreement") || "New Agreement"}
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Total Value</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.agreements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No agreements found. (Agreements are optional).
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.agreements.map((ag) => (
                      <TableRow key={ag.id}>
                        <TableCell className="font-mono text-xs">{ag.code}</TableCell>
                        <TableCell className="font-medium">{ag.title}</TableCell>
                        <TableCell>{ag.startDate}</TableCell>
                        <TableCell>{ag.endDate}</TableCell>
                        <TableCell className="font-semibold">{formatMoney(ag.totalValue, locale)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{ag.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Campaigns */}
        <TabsContent value="campaigns" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("marketingCampaigns") || "Marketing Campaigns"}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Campaign Name</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.campaigns.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        No active or past campaigns found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.campaigns.map((camp) => (
                      <TableRow key={camp.id}>
                        <TableCell className="font-mono text-xs">{camp.code}</TableCell>
                        <TableCell className="font-medium">{localizedName(camp, locale)}</TableCell>
                        <TableCell>{camp.startDate || "—"}</TableCell>
                        <TableCell>{camp.endDate || "—"}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{camp.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Reservations */}
        <TabsContent value="reservations" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("assetReservations") || "Direct & Campaign Asset Reservations"}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reservation #</TableHead>
                    <TableHead>Asset Name</TableHead>
                    <TableHead>Allocation Type</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Net Selling Price</TableHead>
                    <TableHead>Profit</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.reservations.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No reservations recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.reservations.map((res) => (
                      <TableRow key={res.id}>
                        <TableCell className="font-mono text-xs">{res.reservationNumber}</TableCell>
                        <TableCell className="font-medium">{res.assetName}</TableCell>
                        <TableCell>
                          <Badge variant={res.allocationType === "distributable" ? "default" : "outline"}>
                            {res.allocationType}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatNumber(res.quantity, locale)}</TableCell>
                        <TableCell>{formatMoney(res.netSellingPrice, locale)}</TableCell>
                        <TableCell className="text-emerald-600 font-medium">
                          {formatMoney(res.profit, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{res.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 5: Invoices */}
        <TabsContent value="invoices" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("invoicesPartialBilling") || "Tax Invoices & Partial Billing"}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Issue Date</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Net Amount</TableHead>
                    <TableHead>Egyptian WHT</TableHead>
                    <TableHead>Total Payable</TableHead>
                    <TableHead>Billing Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.invoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No invoices issued yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono text-xs">{inv.invoiceNumber}</TableCell>
                        <TableCell>{inv.issueDate}</TableCell>
                        <TableCell>{inv.dueDate}</TableCell>
                        <TableCell>{formatMoney(inv.netAmount, locale)}</TableCell>
                        <TableCell className="text-blue-600 font-mono">
                          {formatMoney(inv.whtAmount, locale)}
                        </TableCell>
                        <TableCell className="font-bold">{formatMoney(inv.totalPayable, locale)}</TableCell>
                        <TableCell>
                          <Badge variant={inv.status === "paid" ? "default" : "secondary"}>
                            {inv.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 6: Payments & Egyptian WHT */}
        <TabsContent value="payments" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("paymentReceiptsWht") || "Payments & Egyptian WHT Certificates"}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Receipt #</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Gross Amount</TableHead>
                    <TableHead>WHT Deducted</TableHead>
                    <TableHead>Net Cash Received</TableHead>
                    <TableHead>WHT Cert Ref</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.payments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No payment records found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.receiptNumber}</TableCell>
                        <TableCell>{p.paymentDate}</TableCell>
                        <TableCell className="capitalize">{p.paymentMethod}</TableCell>
                        <TableCell>{formatMoney(p.grossAmount, locale)}</TableCell>
                        <TableCell className="text-blue-600">{formatMoney(p.whtAmount, locale)}</TableCell>
                        <TableCell className="font-bold text-emerald-600">
                          {formatMoney(p.netReceived, locale)}
                        </TableCell>
                        <TableCell>
                          {p.whtCertificateRef ? (
                            <Badge variant="outline" className="font-mono text-xs">
                              {p.whtCertificateRef}
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
