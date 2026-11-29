import { BUBBLE_COLOR_PRESETS, type UserProfile } from '../types.ts';
import {
  NAME_FONT_PRESETS,
  NAME_FRAME_PRESETS,
  NAME_THEME_PRESETS,
  TEXT_COLOR_PRESETS,
} from './nameThemes.ts';

export const INITIAL_USER_COINS = 250;
export const WHEEL_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes between spins

export interface WheelSegment {
  index: number;
  label: string;
  coins: number;
  weight: number;
  color: string;
  textColor: string;
}

export const LUCK_WHEEL_SEGMENTS: WheelSegment[] = [
  { index: 0, label: '25 كوينز', coins: 25, weight: 24, color: '#1f2937', textColor: '#fde047' },
  { index: 1, label: '100 كوينز', coins: 100, weight: 14, color: '#78350f', textColor: '#fef08a' },
  { index: 2, label: '50 كوينز', coins: 50, weight: 22, color: '#1e3a5f', textColor: '#e0f2fe' },
  { index: 3, label: 'حظ أوفر ✨', coins: 0, weight: 12, color: '#111827', textColor: '#9ca3af' },
  { index: 4, label: '200 كوينز', coins: 200, weight: 8, color: '#4c1d95', textColor: '#f3e8ff' },
  { index: 5, label: '75 كوينز', coins: 75, weight: 15, color: '#065f46', textColor: '#d1fae5' },
  { index: 6, label: '500 كوينز 👑', coins: 500, weight: 3, color: '#b45309', textColor: '#ffffff' },
  { index: 7, label: '150 كوينز', coins: 150, weight: 10, color: '#831843', textColor: '#fce7f3' },
];

export const ITEM_PRICES: Record<string, number> = {
  // Themes (classic is free)
  'theme:classic': 0,
  'theme:pearl_silver': 60,
  'theme:bronze_warrior': 75,
  'theme:ice_crystal': 90,
  'theme:emerald_jewel': 100,
  'theme:ocean_wave': 110,
  'theme:sunset_silk': 120,
  'theme:rose_diamond': 130,
  'theme:toxic_lime': 130,
  'theme:egyptian_turquoise': 140,
  'theme:amethyst_crown': 150,
  'theme:crimson_ruby': 160,
  'theme:cyber_neon': 180,
  'theme:magenta_pulse': 180,
  'theme:lava_ember': 200,
  'theme:royal_fire': 220,
  'theme:shadow_gold': 240,
  'theme:holo_prism': 280,
  'theme:pharaoh_gold': 320,
  'theme:rainbow_wave': 350,

  // Fonts (cairo is free)
  'font:cairo': 0,
  'font:tajawal': 50,
  'font:readex': 70,
  'font:changa': 90,
  'font:amiri': 120,
  'font:lalezar': 140,
  'font:reem_kufi': 160,
  'font:aref_ruqaa': 180,

  // Frames (none is free)
  'frame:none': 0,
  'frame:sparkles': 80,
  'frame:hearts': 100,
  'frame:moon_star': 110,
  'frame:shield': 130,
  'frame:flame': 150,
  'frame:swords': 160,
  'frame:diamond': 180,
  'frame:ankh': 200,
  'frame:gold_pill': 220,
  'frame:neon_pill': 220,
  'frame:wings': 260,
  'frame:crown': 300,
  'frame:royal_brackets': 350,

  // Text colors (default rainbow words & white are free)
  'text:': 0,
  'text:#ffffff': 0,
  'text:#e2e8f0': 50,
  'text:#38bdf8': 70,
  'text:#4ade80': 70,
  'text:#f472b6': 80,
  'text:#fb923c': 80,
  'text:#c084fc': 90,
  'text:#f87171': 90,
  'text:#2dd4bf': 90,
  'text:#bef264': 90,
  'text:#fde047': 120,
  'text:grad:emerald': 180,
  'text:grad:rose': 190,
  'text:grad:cyber': 200,
  'text:grad:fire': 220,
  'text:grad:gold': 260,
  'text:grad:rainbow': 300,

  // Bubble colors (default & #262626 free)
  'bubble:': 0,
  'bubble:#262626': 0,
};

for (const bColor of BUBBLE_COLOR_PRESETS) {
  const key = `bubble:${bColor}`;
  if (ITEM_PRICES[key] === undefined) {
    ITEM_PRICES[key] = bColor === '#ededed' || bColor === '#e1eff6' || bColor === '#f5d8dc' ? 90 : 80;
  }
}

export function getItemPrice(itemKey: string): number {
  if (ITEM_PRICES[itemKey] !== undefined) return ITEM_PRICES[itemKey];
  if (itemKey.startsWith('theme:')) return 120;
  if (itemKey.startsWith('font:')) return 100;
  if (itemKey.startsWith('frame:')) return 150;
  if (itemKey.startsWith('text:')) return 100;
  if (itemKey.startsWith('bubble:')) return 80;
  return 100;
}

export function isItemUnlocked(user: Pick<UserProfile, 'unlockedItems'>, itemKey: string): boolean {
  if (getItemPrice(itemKey) <= 0) return true;
  return Array.isArray(user.unlockedItems) && user.unlockedItems.includes(itemKey);
}

export interface StoreCatalogItem {
  key: string;
  category: 'theme' | 'font' | 'frame' | 'text' | 'bubble';
  rawId: string;
  label: string;
  price: number;
}

export function buildStoreCatalog(): StoreCatalogItem[] {
  const items: StoreCatalogItem[] = [];
  for (const t of NAME_THEME_PRESETS) {
    const key = `theme:${t.id}`;
    items.push({ key, category: 'theme', rawId: t.id, label: t.label, price: getItemPrice(key) });
  }
  for (const f of NAME_FONT_PRESETS) {
    const key = `font:${f.id}`;
    items.push({ key, category: 'font', rawId: f.id, label: f.label, price: getItemPrice(key) });
  }
  for (const fr of NAME_FRAME_PRESETS) {
    const key = `frame:${fr.id}`;
    items.push({ key, category: 'frame', rawId: fr.id, label: fr.label, price: getItemPrice(key) });
  }
  for (const tc of TEXT_COLOR_PRESETS) {
    const key = `text:${tc.value}`;
    items.push({ key, category: 'text', rawId: tc.value, label: tc.label, price: getItemPrice(key) });
  }
  for (const bc of BUBBLE_COLOR_PRESETS) {
    const key = `bubble:${bc}`;
    items.push({ key, category: 'bubble', rawId: bc, label: `مستطيل ${bc}`, price: getItemPrice(key) });
  }
  return items;
}

export const CONTEST_QUESTION_BANK: Array<{
  question: string;
  answer: string;
  prizeCoins: number;
}> = [
  { question: 'ما هي عاصمة مصر؟', answer: 'القاهرة', prizeCoins: 100 },
  { question: 'ما هو أطول نهر في العالم؟', answer: 'النيل', prizeCoins: 120 },
  { question: 'كم عدد سور القرآن الكريم؟', answer: '114', prizeCoins: 150 },
  { question: 'ما هو الكوكب الأحمر؟', answer: 'المريخ', prizeCoins: 100 },
  { question: 'من هو الملقب بسيف الله المسلول؟', answer: 'خالد بن الوليد', prizeCoins: 150 },
  { question: 'ما اسم الملك الفرعوني صاحب القناع الذهبي الشهير؟', answer: 'توت عنخ امون', prizeCoins: 180 },
  { question: 'كم عدد ألوان قوس قزح؟', answer: '7', prizeCoins: 90 },
  { question: 'ما هو أكبر محيط في العالم؟', answer: 'الهادي', prizeCoins: 120 },
  { question: 'ما هي العملة الرسمية في مصر؟', answer: 'الجنيه', prizeCoins: 80 },
  { question: 'كم عدد أيام السنة الكبيسة؟', answer: '366', prizeCoins: 100 },
  { question: 'ما هي أسرع حيوانات البر؟', answer: 'الفهد', prizeCoins: 100 },
  { question: 'من هي الملكة الفرعونية المشهورة بجمالها وذكائها؟', answer: 'كليوباترا', prizeCoins: 150 },
  { question: 'ما هي عاصمة المملكة العربية السعودية؟', answer: 'الرياض', prizeCoins: 100 },
  { question: 'كم عدد أركان الإسلام؟', answer: '5', prizeCoins: 90 },
  { question: 'ما هو أكبر كوكب في المجموعة الشمسية؟', answer: 'المشتري', prizeCoins: 120 },
  { question: 'ما هي اللغة الرسمية في البرازيل؟', answer: 'البرتغالية', prizeCoins: 130 },
  { question: 'كم عدد قارات العالم؟', answer: '7', prizeCoins: 90 },
  { question: 'ما هو الحيوان الملقب بسفينة الصحراء؟', answer: 'الجمل', prizeCoins: 90 },
  { question: 'ما اسم أول خليفة في الإسلام؟', answer: 'ابو بكر الصديق', prizeCoins: 140 },
  { question: 'ما هي أكبر دولة عربية من حيث المساحة؟', answer: 'الجزائر', prizeCoins: 130 },
  { question: 'ما هو المعدن السائل في درجة حرارة الغرفة؟', answer: 'الزئبق', prizeCoins: 140 },
  { question: 'في أي مدينة يوجد المسجد الأقصى؟', answer: 'القدس', prizeCoins: 100 },
  { question: 'كم عدد ساعات اليوم الكامل؟', answer: '24', prizeCoins: 80 },
  { question: 'ما هو أصلب معدن في الطبيعة؟', answer: 'الالماس', prizeCoins: 120 },
  { question: 'ما هي عاصمة دولة الإمارات العربية المتحدة؟', answer: 'ابوظبي', prizeCoins: 110 },
  { question: 'ما اسم الغاز الذي تتنفسه الكائنات الحية؟', answer: 'الاكسجين', prizeCoins: 100 },
  { question: 'كم عدد لاعبي فريق كرة القدم الأساسيين داخل الملعب؟', answer: '11', prizeCoins: 90 },
  { question: 'ما اسم سورة في القرآن تسمى قلب القرآن؟', answer: 'يس', prizeCoins: 130 },
  { question: 'ما هو أطول جبل في العالم؟', answer: 'ايفرست', prizeCoins: 120 },
  { question: 'ما هي عاصمة الأردن؟', answer: 'عمان', prizeCoins: 100 },
];

export function normalizeArabicAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
