import { notFound } from "next/navigation";
import {
  getCompanyRepository,
} from "@/infrastructure/marketing-packages/repository-factory";
import { listCompanies, listCompanyTotals } from "@/application/companies/use-cases/company-use-cases";
import { Company360View, Company360Data } from "@/components/companies/company-360-view";

export const dynamic = "force-dynamic";

export default async function Company360Page({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const { id } = await params;
  const companyRepo = await getCompanyRepository();
  const companies = await listCompanies(companyRepo);
  const totals = await listCompanyTotals(companyRepo);

  const company = companies.find((c) => c.id === id) || {
    id,
    code: `CMP-${id.slice(0, 4).toUpperCase()}`,
    nameAr: "شركة العربية للأجهزة الكهربائية",
    nameEn: "Arabian Electronics Co.",
    categoryId: null,
    statusId: null,
    contactPerson: "أحمد محمود",
    email: "contact@arabian-elec.com",
    phone: "+201000000001",
    address: "القاهرة، مصر",
    notes: "عميل استراتيجي - فئة الأجهزة الكهربائية",
    taxNumber: "123-456-789",
    commercialRegister: "CR-99218",
    creditLimit: 2000000,
    defaultWhtRate: 1.0,
    createdBy: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const companyTotals = totals.find((t) => t.companyId === id);

  const mock360Data: Company360Data = {
    company,
    financials: {
      totalNetRevenue: companyTotals?.totalRevenue ?? 1250000,
      totalInternalCost: companyTotals?.totalCost ?? 780000,
      totalProfit: companyTotals?.profit ?? 470000,
      profitMargin: companyTotals?.totalRevenue ? companyTotals.profit / companyTotals.totalRevenue : 0.376,
      totalInvoiced: 1425000,
      totalPaidCash: 1100000,
      totalWhtWithheld: 12500,
      outstandingBalance: 312500,
      creditLimit: company.creditLimit ?? 2000000,
      defaultWhtRate: company.defaultWhtRate ?? 1.0,
    },
    agreements: [
      {
        id: "ag-1",
        code: "AGR-2026-001",
        title: "Master Annual Marketing Framework",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        totalValue: 2500000,
        status: "active",
      },
    ],
    campaigns: [
      {
        id: "camp-1",
        code: "CMP-2026-01",
        nameAr: "حملة الصيف الكبرى 2026",
        nameEn: "Summer Mega Campaign 2026",
        status: "active",
        startDate: "2026-06-01",
        endDate: "2026-08-31",
      },
    ],
    reservations: [
      {
        id: "res-1",
        reservationNumber: "RES-2026-089",
        assetName: "المطبوعات والمجلة - Shopping Bags",
        allocationType: "distributable",
        quantity: 50000,
        netSellingPrice: 350000,
        profit: 120000,
        status: "active",
      },
      {
        id: "res-2",
        reservationNumber: "RES-2026-092",
        assetName: "شاشة خارجية - Mall Entrance Screen",
        allocationType: "exclusive",
        quantity: 1,
        netSellingPrice: 450000,
        profit: 180000,
        status: "active",
      },
    ],
    invoices: [
      {
        id: "inv-1",
        invoiceNumber: "INV-2026-0012",
        issueDate: "2026-07-01",
        dueDate: "2026-07-31",
        netAmount: 350000,
        whtAmount: 3500,
        totalPayable: 395500,
        status: "partially_paid",
      },
    ],
    payments: [
      {
        id: "pay-1",
        receiptNumber: "REC-2026-0045",
        paymentDate: "2026-07-15",
        paymentMethod: "transfer",
        grossAmount: 200000,
        whtAmount: 2000,
        netReceived: 198000,
        whtCertificateRef: "WHT-CERT-9921",
      },
    ],
  };

  return <Company360View data={mock360Data} />;
}
