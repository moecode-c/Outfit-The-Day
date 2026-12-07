import type { Model } from 'mongoose';

/** Data every OTD database needs: delivery areas, the category tree and the legal/info pages. Used by seed.ts (demo) and setup.ts (production). */

/** English, Arabic, default shipping fee in piasters, delivery days. */
const GOVS: [string, string, number, number][] = [
  ['Cairo', 'القاهرة', 5000, 2], ['Giza', 'الجيزة', 5000, 2], ['Alexandria', 'الإسكندرية', 6000, 3], ['Qalyubia', 'القليوبية', 5500, 2],
  ['Sharqia', 'الشرقية', 6500, 3], ['Dakahlia', 'الدقهلية', 6500, 3], ['Gharbia', 'الغربية', 6500, 3], ['Monufia', 'المنوفية', 6500, 3],
  ['Beheira', 'البحيرة', 6500, 3], ['Kafr El Sheikh', 'كفر الشيخ', 7000, 4], ['Damietta', 'دمياط', 7000, 4], ['Port Said', 'بورسعيد', 7000, 3],
  ['Ismailia', 'الإسماعيلية', 7000, 3], ['Suez', 'السويس', 7000, 3], ['Faiyum', 'الفيوم', 7000, 4], ['Beni Suef', 'بني سويف', 7500, 4],
  ['Minya', 'المنيا', 8000, 4], ['Asyut', 'أسيوط', 8500, 5], ['Sohag', 'سوهاج', 8500, 5], ['Qena', 'قنا', 9000, 5],
  ['Luxor', 'الأقصر', 9000, 5], ['Aswan', 'أسوان', 9500, 6], ['Red Sea', 'البحر الأحمر', 9500, 5], ['Matrouh', 'مطروح', 9500, 6],
  ['North Sinai', 'شمال سيناء', 10000, 6], ['South Sinai', 'جنوب سيناء', 10000, 6], ['New Valley', 'الوادي الجديد', 11000, 7],
];
const CITIES: Record<string, string[]> = {
  Cairo: ['Nasr City', 'Heliopolis', 'Maadi', 'Zamalek', 'New Cairo', 'Downtown', 'Shubra', 'Mokattam'],
  Giza: ['Dokki', 'Mohandessin', '6th of October', 'Sheikh Zayed', 'Haram', 'Agouza'],
  Alexandria: ['Smouha', 'Sidi Gaber', 'Stanley', 'Miami', 'Agami', 'Gleem'],
};

export const GOVERNORATES = GOVS.map(([en, ar, shippingFee, etaDays], sort) => ({ name: { en, ar }, cities: CITIES[en] ?? [], shippingFee, etaDays, sort }));

type Cat = { slug: string; en: string; ar: string; deps: string[]; children?: Cat[]; returnable?: boolean };
const CATEGORIES: Cat[] = [
  { slug: 'clothing', en: 'Clothing', ar: 'ملابس', deps: ['WOMEN', 'MEN', 'KIDS'], children: [
    { slug: 'dresses', en: 'Dresses', ar: 'فساتين', deps: ['WOMEN', 'KIDS'] },
    { slug: 'tops', en: 'Tops & Shirts', ar: 'بلوزات وقمصان', deps: ['WOMEN', 'MEN', 'KIDS'] },
    { slug: 'knitwear', en: 'Knitwear', ar: 'تريكو', deps: ['WOMEN', 'MEN'] },
    { slug: 'trousers', en: 'Trousers', ar: 'بناطيل', deps: ['WOMEN', 'MEN', 'KIDS'] },
    { slug: 'outerwear', en: 'Coats & Jackets', ar: 'معاطف وجواكت', deps: ['WOMEN', 'MEN', 'KIDS'] },
    { slug: 'modest', en: 'Modest Wear', ar: 'ملابس محتشمة', deps: ['WOMEN'] },
    { slug: 'swimwear', en: 'Swimwear', ar: 'ملابس سباحة', deps: ['WOMEN', 'MEN'], returnable: false },
    { slug: 'underwear', en: 'Underwear & Lingerie', ar: 'ملابس داخلية', deps: ['WOMEN', 'MEN'], returnable: false },
  ] },
  { slug: 'shoes', en: 'Shoes', ar: 'أحذية', deps: ['WOMEN', 'MEN', 'KIDS'], children: [
    { slug: 'sneakers', en: 'Sneakers', ar: 'سنيكرز', deps: ['WOMEN', 'MEN', 'KIDS'] },
    { slug: 'heels', en: 'Heels', ar: 'كعب عالي', deps: ['WOMEN'] },
    { slug: 'loafers', en: 'Loafers', ar: 'لوفر', deps: ['WOMEN', 'MEN'] },
  ] },
  { slug: 'bags', en: 'Bags', ar: 'حقائب', deps: ['WOMEN', 'MEN'] },
  { slug: 'accessories', en: 'Accessories', ar: 'إكسسوارات', deps: ['WOMEN', 'MEN', 'KIDS'], children: [
    { slug: 'jewellery', en: 'Jewellery', ar: 'مجوهرات', deps: ['WOMEN', 'MEN'] },
    { slug: 'scarves', en: 'Scarves & Hijabs', ar: 'أوشحة وطرح', deps: ['WOMEN'] },
    { slug: 'belts', en: 'Belts', ar: 'أحزمة', deps: ['WOMEN', 'MEN'] },
  ] },
];

/** Inserts the category tree; returns the documents by slug. */
export async function insertCategories(model: Model<any>, image?: (slug: string) => string) {
  const bySlug: Record<string, any> = {};
  let sort = 0;
  const insert = async (c: Cat, parent: any = null) => {
    bySlug[c.slug] = await model.create({ slug: c.slug, name: { en: c.en, ar: c.ar }, departments: c.deps, parent, sort: sort++, returnable: c.returnable !== false, image: image?.(c.slug) });
    for (const ch of c.children ?? []) await insert(ch, bySlug[c.slug]._id);
  };
  for (const c of CATEGORIES) await insert(c);
  return bySlug;
}

const placeholder = (en: string, ar: string) => ({
  en: `<p>${en}</p><p><em>Placeholder text — to be replaced with copy reviewed by an Egyptian lawyer before launch.</em></p>`,
  ar: `<p>${ar}</p><p><em>نص مؤقت — سيتم استبداله بنص يراجعه محامٍ مصري قبل الإطلاق.</em></p>`,
});
export const PAGES = [
  { slug: 'about', title: { en: 'About OTD', ar: 'عن OTD' }, body: placeholder('Outfit The Day brings Egypt’s independent fashion houses together in one curated destination.', 'يجمع Outfit The Day دور الأزياء المصرية المستقلة في وجهة واحدة مختارة بعناية.') },
  { slug: 'contact', title: { en: 'Contact', ar: 'تواصل معنا' }, body: placeholder('Email hello@otd.eg — we reply within one working day.', 'راسلنا على hello@otd.eg — نرد خلال يوم عمل.') },
  { slug: 'terms', title: { en: 'Terms & Conditions', ar: 'الشروط والأحكام' }, body: placeholder('These terms govern your use of OTD.', 'تحكم هذه الشروط استخدامك لـ OTD.') },
  { slug: 'privacy', title: { en: 'Privacy Policy', ar: 'سياسة الخصوصية' }, body: placeholder('How we collect and protect your data.', 'كيف نجمع بياناتك ونحميها.') },
  { slug: 'returns', title: { en: 'Return Policy', ar: 'سياسة الإرجاع' }, body: placeholder('Return within 14 days of delivery. The brand covers return shipping for faulty or wrong items; otherwise the customer does. Underwear and swimwear are final sale.', 'يمكنك الإرجاع خلال ١٤ يومًا من الاستلام. تتحمل الماركة تكلفة الشحن للمنتجات المعيبة أو الخاطئة، وفيما عدا ذلك يتحملها العميل. الملابس الداخلية وملابس السباحة غير قابلة للإرجاع.') },
  { slug: 'faq', title: { en: 'FAQ', ar: 'الأسئلة الشائعة' }, body: placeholder('How does InstaPay work? Send the exact amount to the brand’s InstaPay handle and upload the screenshot.', 'كيف يعمل إنستاباي؟ أرسل المبلغ بالضبط إلى حساب الماركة وارفع صورة التحويل.') },
  { slug: 'seller-agreement', title: { en: 'Seller Agreement', ar: 'اتفاقية البائع' }, body: placeholder('Commission, billing cycle, late payment and suspension terms for brands selling on OTD.', 'شروط العمولة ودورة الفواتير والتأخر في السداد والإيقاف للماركات على OTD.') },
];
