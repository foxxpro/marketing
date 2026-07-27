-- Seed data for local development: branches + master assets catalog
-- drawn from the item categories in the Marketing Packages spec.

insert into public.branches (code, name_ar, name_en) values
  ('BR-A', 'الفرع أ', 'Branch A'),
  ('BR-B', 'الفرع ب', 'Branch B'),
  ('BR-C', 'الفرع ج', 'Branch C');

insert into public.master_assets
  (code, name_ar, name_en, category, unit_type, default_cost, default_price)
values
  ('AST-MAG-LOC', 'موقع مميز بالمجلة', 'Premium Magazine Location', 'print', 'edition', 500, 900),
  ('AST-MAG-COVER', 'غلاف المجلة', 'Magazine Cover', 'print', 'edition', 1200, 2000),
  ('AST-MAG-FLYER', 'فلاير المجلة', 'Magazine Flyer', 'print', 'edition', 300, 550),
  ('AST-MAG-AD', 'إعلان المجلة', 'Magazine Advertisement', 'print', 'edition', 400, 700),
  ('AST-BAGS', 'أكياس تسوق', 'Shopping Bags', 'branded-goods', 'ton', 8000, 12000),
  ('AST-CARTS', 'عربات تسوق', 'Shopping Carts', 'branded-goods', 'unit', 150, 250),
  ('AST-RECEIPTS', 'إيصالات الكاشير', 'Cashier Receipts', 'branded-goods', 'receipt', 0.02, 0.05),
  ('AST-DIGITAL-SCREEN', 'شاشات رقمية', 'Digital Screens', 'outdoor', 'screen', 2000, 3500),
  ('AST-LED-SCREEN', 'شاشات LED', 'LED Screens', 'outdoor', 'screen', 3000, 5000),
  ('AST-BILLBOARD', 'لوحات إعلانية خارجية', 'Outdoor Billboards', 'outdoor', 'billboard', 5000, 9000),
  ('AST-COLUMN', 'أعمدة إعلانية', 'Advertising Columns', 'outdoor', 'column', 1000, 1800),
  ('AST-WALL', 'جدران إعلانية', 'Advertising Walls', 'outdoor', 'wall', 1500, 2600),
  ('AST-GATE', 'بوابات الفروع', 'Branch Gates', 'outdoor', 'gate', 800, 1400),
  ('AST-TRUCK', 'شاحنات التوصيل', 'Delivery Trucks', 'fleet', 'vehicle', 1200, 2000),
  ('AST-VEHICLE', 'مركبات التوصيل', 'Delivery Vehicles', 'fleet', 'vehicle', 900, 1500),
  ('AST-BUS', 'إعلانات الحافلات', 'Bus Advertising', 'fleet', 'vehicle', 2500, 4200),
  ('AST-FB-POST', 'منشورات فيسبوك', 'Facebook Posts', 'social', 'post', 50, 120),
  ('AST-IG-POST', 'منشورات انستقرام', 'Instagram Posts', 'social', 'post', 50, 120),
  ('AST-REELS', 'ريلز', 'Reels', 'social', 'post', 150, 350),
  ('AST-STORIES', 'ستوريز', 'Stories', 'social', 'post', 40, 90),
  ('AST-VIDEO-AD', 'إعلان فيديو', 'Video Advertisement', 'social', 'video', 800, 1500),
  ('AST-SMS', 'حملة SMS', 'SMS Campaign', 'digital', 'message', 0.03, 0.06),
  ('AST-WHATSAPP', 'حملة واتساب', 'WhatsApp Campaign', 'digital', 'message', 0.04, 0.08),
  ('AST-EMAIL', 'حملة بريد إلكتروني', 'Email Campaign', 'digital', 'message', 0.01, 0.03);
