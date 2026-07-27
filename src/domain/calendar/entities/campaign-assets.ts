// src/domain/calendar/entities/campaign-assets.ts
// كتالوج أصول/عناصر الحملات التسويقية — مصنّفة حسب الفئة
// Marketing campaign asset catalog — grouped by category

export interface CampaignAsset {
  code: string;   // e.g. "AST-BILLBOARD"
  name: string;   // Arabic display name
  category: string;
}

// Category display order + brand color per category
export const CAMPAIGN_CATEGORIES: string[] = [
  'الإعلانات الخارجية والشاشات',
  'وسائل التواصل الاجتماعي',
  'الحملات الرقمية',
  'المطبوعات والمجلة',
  'الأسطول والمواصلات',
  'المنتجات الدعائية',
];

export const CATEGORY_COLORS: Record<string, string> = {
  'الإعلانات الخارجية والشاشات': '#F59E0B',
  'وسائل التواصل الاجتماعي': '#EC4899',
  'الحملات الرقمية': '#8B5CF6',
  'المطبوعات والمجلة': '#3B82F6',
  'الأسطول والمواصلات': '#14B8A6',
  'المنتجات الدعائية': '#10B981',
};

export const CAMPAIGN_ASSETS: CampaignAsset[] = [
  { code: 'AST-BAGS', name: 'أكياس تسوق', category: 'المنتجات الدعائية' },
  { code: 'AST-BILLBOARD', name: 'لوحات إعلانية خارجية', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-BUS', name: 'إعلانات الحافلات', category: 'الأسطول والمواصلات' },
  { code: 'AST-CARTS', name: 'عربات تسوق', category: 'المنتجات الدعائية' },
  { code: 'AST-COLUMN', name: 'أعمدة إعلانية', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-DIGITAL-SCREEN', name: 'شاشات رقمية', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-EMAIL', name: 'حملة بريد إلكتروني', category: 'الحملات الرقمية' },
  { code: 'AST-FB-POST', name: 'منشورات فيسبوك', category: 'وسائل التواصل الاجتماعي' },
  { code: 'AST-GATE', name: 'بوابات الفروع', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-IG-POST', name: 'منشورات انستقرام', category: 'وسائل التواصل الاجتماعي' },
  { code: 'AST-LED-SCREEN', name: 'شاشات LED', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-MAG-AD', name: 'إعلان المجلة', category: 'المطبوعات والمجلة' },
  { code: 'AST-MAG-COVER', name: 'غلاف المجلة', category: 'المطبوعات والمجلة' },
  { code: 'AST-MAG-FLYER', name: 'فلاير المجلة', category: 'المطبوعات والمجلة' },
  { code: 'AST-MAG-LOC', name: 'موقع مميز بالمجلة', category: 'المطبوعات والمجلة' },
  { code: 'AST-RECEIPTS', name: 'إيصالات الكاشير', category: 'المنتجات الدعائية' },
  { code: 'AST-REELS', name: 'ريلز', category: 'وسائل التواصل الاجتماعي' },
  { code: 'AST-SMS', name: 'حملة SMS', category: 'الحملات الرقمية' },
  { code: 'AST-STORIES', name: 'ستوريز', category: 'وسائل التواصل الاجتماعي' },
  { code: 'AST-TRUCK', name: 'شاحنات التوصيل', category: 'الأسطول والمواصلات' },
  { code: 'AST-VEHICLE', name: 'مركبات التوصيل', category: 'الأسطول والمواصلات' },
  { code: 'AST-VIDEO-AD', name: 'إعلان فيديو', category: 'وسائل التواصل الاجتماعي' },
  { code: 'AST-WALL', name: 'جدران إعلانية', category: 'الإعلانات الخارجية والشاشات' },
  { code: 'AST-WHATSAPP', name: 'حملة واتساب', category: 'الحملات الرقمية' },
];

// Fast lookup maps
export const ASSET_BY_CODE: Record<string, CampaignAsset> = Object.fromEntries(
  CAMPAIGN_ASSETS.map((a) => [a.code, a]),
);

// Assets grouped by category, preserving CAMPAIGN_CATEGORIES order
export const ASSETS_BY_CATEGORY: Array<{ category: string; color: string; assets: CampaignAsset[] }> =
  CAMPAIGN_CATEGORIES.map((category) => ({
    category,
    color: CATEGORY_COLORS[category] ?? '#6366F1',
    assets: CAMPAIGN_ASSETS.filter((a) => a.category === category),
  }));

/** Display label (Arabic name) for an asset code; falls back to the raw code. */
export function assetLabel(code: string): string {
  return ASSET_BY_CODE[code]?.name ?? code;
}

/** Category color for an asset code; falls back to indigo. */
export function assetColor(code: string): string {
  const cat = ASSET_BY_CODE[code]?.category;
  return (cat && CATEGORY_COLORS[cat]) || '#6366F1';
}
