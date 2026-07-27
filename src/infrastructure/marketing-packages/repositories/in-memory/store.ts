import { MasterAsset } from "@/domain/marketing-packages/entities/master-asset";
import { PackageTemplate } from "@/domain/marketing-packages/entities/package-template";
import { LookupValue } from "@/domain/settings/entities/lookup-value";
import { Company } from "@/domain/companies/entities/company";
import { Campaign } from "@/domain/campaigns/entities/campaign";

export interface BranchRecord {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

interface InMemoryDb {
  lookups: LookupValue[];
  masterAssets: MasterAsset[];
  branches: BranchRecord[];
  packageTemplates: PackageTemplate[];
  companies: Company[];
  campaigns: Campaign[];
  auditLogs: unknown[];
}

// Dev-only fallback store, used when Supabase env vars are not configured.
// Mirrors supabase/migrations + seed so both environments start identically.
function seed(): InMemoryDb {
  const now = new Date().toISOString();

  let sort = 0;
  const lookup = (
    lookupType: LookupValue["lookupType"],
    code: string,
    nameAr: string,
    nameEn: string,
    domain: string | null = null,
    isSystem = false
  ): LookupValue => ({
    id: crypto.randomUUID(),
    lookupType,
    domain,
    code,
    nameAr,
    nameEn,
    sortOrder: sort++,
    isActive: true,
    isSystem,
    createdAt: now,
    updatedAt: now,
  });

  const lookups: LookupValue[] = [
    lookup("asset_category", "print", "المطبوعات والمجلة", "Print & Magazine", null, true),
    lookup("asset_category", "branded-goods", "المنتجات الدعائية", "Branded Goods", null, true),
    lookup("asset_category", "outdoor", "الإعلانات الخارجية والشاشات", "Outdoor & Screens", null, true),
    lookup("asset_category", "fleet", "الأسطول والمواصلات", "Fleet & Transit", null, true),
    lookup("asset_category", "social", "وسائل التواصل الاجتماعي", "Social Media", null, true),
    lookup("asset_category", "digital", "الحملات الرقمية", "Digital Campaigns", null, true),
    lookup("unit", "edition", "إصدار", "Edition"),
    lookup("unit", "ton", "طن", "Ton"),
    lookup("unit", "unit", "وحدة", "Unit"),
    lookup("unit", "receipt", "إيصال", "Receipt"),
    lookup("unit", "screen", "شاشة", "Screen"),
    lookup("unit", "billboard", "لوحة", "Billboard"),
    lookup("unit", "column", "عمود", "Column"),
    lookup("unit", "wall", "جدار", "Wall"),
    lookup("unit", "gate", "بوابة", "Gate"),
    lookup("unit", "vehicle", "مركبة", "Vehicle"),
    lookup("unit", "post", "منشور", "Post"),
    lookup("unit", "video", "فيديو", "Video"),
    lookup("unit", "message", "رسالة", "Message"),
    lookup("status", "available", "متاح", "Available", "asset", true),
    lookup("status", "reserved", "محجوز", "Reserved", "asset", true),
    lookup("status", "inside_campaign", "داخل حملة", "Inside Campaign", "asset", true),
    lookup("status", "outside_campaign", "خارج حملة", "Outside Campaign", "asset", true),
    lookup("status", "under_maintenance", "تحت الصيانة", "Under Maintenance", "asset", true),
    lookup("status", "archived", "مؤرشف", "Archived", "asset", true),
    lookup("status", "active", "نشط", "Active", "company", true),
    lookup("status", "inactive", "غير نشط", "Inactive", "company", true),
    lookup("status", "prospect", "محتمل", "Prospect", "company", true),
    lookup("status", "draft", "مسودة", "Draft", "campaign", true),
    lookup("status", "active", "نشطة", "Active", "campaign", true),
    lookup("status", "completed", "مكتملة", "Completed", "campaign", true),
    lookup("status", "cancelled", "ملغاة", "Cancelled", "campaign", true),
    lookup("company_category", "retail", "تجزئة", "Retail"),
    lookup("company_category", "fmcg", "سلع استهلاكية", "FMCG"),
    lookup("company_category", "realestate", "عقارات", "Real Estate"),
    lookup("company_category", "services", "خدمات", "Services"),
    lookup("company_category", "other", "أخرى", "Other"),
    lookup("campaign_type", "package", "من باقة", "From Package"),
    lookup("campaign_type", "custom", "مخصصة", "Custom"),
    lookup("campaign_type", "standalone", "أصول منفردة", "Standalone Assets"),
    lookup("payment_method", "cash", "نقدي", "Cash"),
    lookup("payment_method", "transfer", "تحويل بنكي", "Bank Transfer"),
    lookup("payment_method", "cheque", "شيك", "Cheque"),
    lookup("payment_method", "card", "بطاقة", "Card"),
    lookup("contract_type", "annual", "سنوي", "Annual"),
    lookup("contract_type", "seasonal", "موسمي", "Seasonal"),
    lookup("contract_type", "one_time", "مرة واحدة", "One-time"),
  ];

  const lookupId = (
    lookupType: string,
    code: string,
    domain: string | null = null
  ): string => {
    const found = lookups.find(
      (l) =>
        l.lookupType === lookupType &&
        l.code === code &&
        (domain === null ? true : l.domain === domain)
    );
    if (!found) throw new Error(`Seed lookup not found: ${lookupType}/${code}`);
    return found.id;
  };

  const availableStatus = lookupId("status", "available", "asset");

  const asset = (
    code: string,
    nameAr: string,
    nameEn: string,
    categoryCode: string,
    unitCode: string,
    defaultCost: number,
    defaultPrice: number,
    assetType: "physical" | "digital" = "physical"
  ): MasterAsset => ({
    id: crypto.randomUUID(),
    code,
    nameAr,
    nameEn,
    categoryId: lookupId("asset_category", categoryCode),
    unitId: lookupId("unit", unitCode),
    statusId: availableStatus,
    assetType,
    defaultCost,
    defaultPrice,
    isActive: true,
    isAvailable: true,
    mall: null,
    branchId: null,
    floor: null,
    zone: null,
    locationCode: null,
    descriptionAr: null,
    descriptionEn: null,
    images: [],
    createdAt: now,
    updatedAt: now,
  });

  return {
    lookups,
    branches: [
      { id: crypto.randomUUID(), code: "BR-A", nameAr: "الفرع أ", nameEn: "Branch A", isActive: true },
      { id: crypto.randomUUID(), code: "BR-B", nameAr: "الفرع ب", nameEn: "Branch B", isActive: true },
      { id: crypto.randomUUID(), code: "BR-C", nameAr: "الفرع ج", nameEn: "Branch C", isActive: true },
    ],
    masterAssets: [
      asset("AST-MAG-LOC", "موقع مميز بالمجلة", "Premium Magazine Location", "print", "edition", 500, 900),
      asset("AST-MAG-COVER", "غلاف المجلة", "Magazine Cover", "print", "edition", 1200, 2000),
      asset("AST-MAG-FLYER", "فلاير المجلة", "Magazine Flyer", "print", "edition", 300, 550),
      asset("AST-MAG-AD", "إعلان المجلة", "Magazine Advertisement", "print", "edition", 400, 700),
      asset("AST-BAGS", "أكياس تسوق", "Shopping Bags", "branded-goods", "ton", 8000, 12000),
      asset("AST-CARTS", "عربات تسوق", "Shopping Carts", "branded-goods", "unit", 150, 250),
      asset("AST-RECEIPTS", "إيصالات الكاشير", "Cashier Receipts", "branded-goods", "receipt", 0.02, 0.05),
      asset("AST-DIGITAL-SCREEN", "شاشات رقمية", "Digital Screens", "outdoor", "screen", 2000, 3500),
      asset("AST-LED-SCREEN", "شاشات LED", "LED Screens", "outdoor", "screen", 3000, 5000),
      asset("AST-BILLBOARD", "لوحات إعلانية خارجية", "Outdoor Billboards", "outdoor", "billboard", 5000, 9000),
      asset("AST-COLUMN", "أعمدة إعلانية", "Advertising Columns", "outdoor", "column", 1000, 1800),
      asset("AST-WALL", "جدران إعلانية", "Advertising Walls", "outdoor", "wall", 1500, 2600),
      asset("AST-GATE", "بوابات الفروع", "Branch Gates", "outdoor", "gate", 800, 1400),
      asset("AST-TRUCK", "شاحنات التوصيل", "Delivery Trucks", "fleet", "vehicle", 1200, 2000),
      asset("AST-VEHICLE", "مركبات التوصيل", "Delivery Vehicles", "fleet", "vehicle", 900, 1500),
      asset("AST-BUS", "إعلانات الحافلات", "Bus Advertising", "fleet", "vehicle", 2500, 4200),
      asset("AST-FB-POST", "منشورات فيسبوك", "Facebook Posts", "social", "post", 50, 120, "digital"),
      asset("AST-IG-POST", "منشورات انستقرام", "Instagram Posts", "social", "post", 50, 120, "digital"),
      asset("AST-REELS", "ريلز", "Reels", "social", "post", 150, 350, "digital"),
      asset("AST-STORIES", "ستوريز", "Stories", "social", "post", 40, 90, "digital"),
      asset("AST-VIDEO-AD", "إعلان فيديو", "Video Advertisement", "social", "video", 800, 1500, "digital"),
      asset("AST-SMS", "حملة SMS", "SMS Campaign", "digital", "message", 0.03, 0.06, "digital"),
      asset("AST-WHATSAPP", "حملة واتساب", "WhatsApp Campaign", "digital", "message", 0.04, 0.08, "digital"),
      asset("AST-EMAIL", "حملة بريد إلكتروني", "Email Campaign", "digital", "message", 0.01, 0.03, "digital"),
    ],
    packageTemplates: [],
    companies: [
      {
        id: "comp-1",
        code: "CMP-ELE-001",
        nameAr: "شركة العربية للأجهزة الكهربائية",
        nameEn: "Arabian Electronics Co.",
        categoryId: lookupId("company_category", "retail"),
        statusId: lookupId("status", "active", "company"),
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "comp-2",
        code: "CMP-FURN-002",
        nameAr: "مجموعة الأصيل للأثاث والديكور",
        nameEn: "Al-Aseel Furniture Group",
        categoryId: lookupId("company_category", "realestate"),
        statusId: lookupId("status", "active", "company"),
        contactPerson: "سارة حسن",
        email: "info@alaseel-furniture.com",
        phone: "+201000000002",
        address: "الجيزة، مصر",
        notes: "عميل مميز",
        taxNumber: "987-654-321",
        commercialRegister: "CR-44120",
        creditLimit: 1500000,
        defaultWhtRate: 1.0,
        createdBy: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    campaigns: [],
    auditLogs: [],
  };
}

const globalStore = globalThis as unknown as { __ameInMemoryDb?: InMemoryDb };

export function getInMemoryDb(): InMemoryDb {
  if (!globalStore.__ameInMemoryDb) {
    globalStore.__ameInMemoryDb = seed();
  }
  return globalStore.__ameInMemoryDb;
}
