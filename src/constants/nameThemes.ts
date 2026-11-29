export interface NameThemePreset {
  id: string;
  label: string;
  previewColor: string;
  gradient?: string;
  solidColor?: string;
  glowShadow?: string;
  pillBg?: string;
  pillBorder?: string;
}

export interface NameFontPreset {
  id: string;
  label: string;
  fontFamily: string;
  fontWeight?: string;
  letterSpacing?: string;
}

export interface NameFramePreset {
  id: string;
  label: string;
  prefix: string;
  suffix: string;
  badgeStyle?: 'gold' | 'neon' | 'royal' | 'ruby' | 'emerald';
}

export interface TextColorPreset {
  id: string;
  value: string; // '' = animated multi-color, '#hex', or 'grad:...'
  label: string;
  swatch: string;
  gradient?: string;
  glowShadow?: string;
}

export const NAME_THEME_PRESETS: NameThemePreset[] = [
  {
    id: 'classic',
    label: 'كلاسيكي أبيض',
    previewColor: '#ffffff',
    solidColor: '#ffffff',
  },
  {
    id: 'pharaoh_gold',
    label: 'ذهب فرعوني',
    previewColor: '#fbbf24',
    gradient: 'linear-gradient(110deg, #fef08a 0%, #f59e0b 45%, #fde047 75%, #d97706 100%)',
    glowShadow: '0 0 10px rgba(251, 191, 36, 0.55)',
  },
  {
    id: 'royal_fire',
    label: 'نار ملكية',
    previewColor: '#fb923c',
    gradient: 'linear-gradient(110deg, #fef08a 0%, #f97316 45%, #ef4444 80%, #fde047 100%)',
    glowShadow: '0 0 11px rgba(249, 115, 22, 0.6)',
  },
  {
    id: 'rainbow_wave',
    label: 'قوس قزح',
    previewColor: '#ec4899',
    gradient:
      'linear-gradient(110deg, #f43f5e 0%, #f59e0b 20%, #22c55e 45%, #06b6d4 70%, #a855f7 90%, #f43f5e 100%)',
    glowShadow: '0 0 10px rgba(168, 85, 247, 0.45)',
  },
  {
    id: 'cyber_neon',
    label: 'نيون سماوي',
    previewColor: '#22d3ee',
    gradient: 'linear-gradient(110deg, #cffafe 0%, #22d3ee 45%, #3b82f6 85%, #67e8f9 100%)',
    glowShadow: '0 0 12px rgba(34, 211, 238, 0.7)',
  },
  {
    id: 'magenta_pulse',
    label: 'نيون فوشيا',
    previewColor: '#f472b6',
    gradient: 'linear-gradient(110deg, #fbcfe8 0%, #ec4899 50%, #a855f7 90%)',
    glowShadow: '0 0 12px rgba(236, 72, 153, 0.7)',
  },
  {
    id: 'emerald_jewel',
    label: 'زمردي مشع',
    previewColor: '#34d399',
    gradient: 'linear-gradient(110deg, #bbf7d0 0%, #10b981 50%, #14b8a6 90%)',
    glowShadow: '0 0 10px rgba(16, 185, 129, 0.6)',
  },
  {
    id: 'crimson_ruby',
    label: 'ياقوتي قرمزي',
    previewColor: '#f87171',
    gradient: 'linear-gradient(110deg, #fecaca 0%, #ef4444 50%, #be123c 90%)',
    glowShadow: '0 0 11px rgba(239, 68, 68, 0.65)',
  },
  {
    id: 'ice_crystal',
    label: 'جليد ماسي',
    previewColor: '#bae6fd',
    gradient: 'linear-gradient(110deg, #ffffff 0%, #bae6fd 45%, #60a5fa 85%, #f0f9ff 100%)',
    glowShadow: '0 0 10px rgba(186, 230, 253, 0.65)',
  },
  {
    id: 'amethyst_crown',
    label: 'جمشت ملكي',
    previewColor: '#c084fc',
    gradient: 'linear-gradient(110deg, #f3e8ff 0%, #a855f7 50%, #6366f1 90%)',
    glowShadow: '0 0 11px rgba(168, 85, 247, 0.65)',
  },
  {
    id: 'sunset_silk',
    label: 'غروب حريري',
    previewColor: '#fda4af',
    gradient: 'linear-gradient(110deg, #fde68a 0%, #fb7185 50%, #c084fc 100%)',
    glowShadow: '0 0 10px rgba(251, 113, 133, 0.5)',
  },
  {
    id: 'toxic_lime',
    label: 'ليزر أخضر',
    previewColor: '#a3e635',
    gradient: 'linear-gradient(110deg, #ecfccb 0%, #84cc16 50%, #22c55e 100%)',
    glowShadow: '0 0 11px rgba(132, 204, 22, 0.65)',
  },
  {
    id: 'egyptian_turquoise',
    label: 'فيروزي فرعوني',
    previewColor: '#2dd4bf',
    gradient: 'linear-gradient(110deg, #99f6e4 0%, #14b8a6 45%, #fbbf24 100%)',
    glowShadow: '0 0 10px rgba(45, 212, 191, 0.55)',
  },
  {
    id: 'bronze_warrior',
    label: 'برونزي محارب',
    previewColor: '#fdba74',
    gradient: 'linear-gradient(110deg, #ffedd5 0%, #d97706 50%, #9a3412 100%)',
    glowShadow: '0 0 9px rgba(217, 119, 6, 0.5)',
  },
  {
    id: 'holo_prism',
    label: 'هولوجرام لؤلؤي',
    previewColor: '#e9d5ff',
    gradient: 'linear-gradient(110deg, #a5f3fc 0%, #f5d0fe 35%, #fef08a 70%, #99f6e4 100%)',
    glowShadow: '0 0 11px rgba(245, 208, 254, 0.6)',
  },
  {
    id: 'pearl_silver',
    label: 'فضي معدني',
    previewColor: '#e2e8f0',
    gradient: 'linear-gradient(110deg, #ffffff 0%, #94a3b8 50%, #f8fafc 100%)',
    glowShadow: '0 0 8px rgba(226, 232, 240, 0.5)',
  },
  {
    id: 'rose_diamond',
    label: 'وردي ألماسي',
    previewColor: '#f9a8d4',
    gradient: 'linear-gradient(110deg, #fff1f2 0%, #f472b6 50%, #fb7185 100%)',
    glowShadow: '0 0 11px rgba(244, 114, 182, 0.6)',
  },
  {
    id: 'ocean_wave',
    label: 'موج المحيط',
    previewColor: '#38bdf8',
    gradient: 'linear-gradient(110deg, #e0f2fe 0%, #0284c7 50%, #06b6d4 100%)',
    glowShadow: '0 0 11px rgba(56, 189, 248, 0.6)',
  },
  {
    id: 'lava_ember',
    label: 'جمر بركاني',
    previewColor: '#fb7185',
    gradient: 'linear-gradient(110deg, #fed7aa 0%, #dc2626 55%, #f59e0b 100%)',
    glowShadow: '0 0 12px rgba(220, 38, 38, 0.65)',
  },
  {
    id: 'shadow_gold',
    label: 'ملكي داكن مذهب',
    previewColor: '#fde047',
    solidColor: '#fde047',
    pillBg: 'rgba(24, 18, 4, 0.9)',
    pillBorder: 'rgba(251, 191, 36, 0.75)',
    glowShadow: '0 0 10px rgba(251, 191, 36, 0.45)',
  },
];

export const NAME_FONT_PRESETS: NameFontPreset[] = [
  { id: 'cairo', label: 'كايرو عصري', fontFamily: "'Cairo', sans-serif", fontWeight: '800' },
  { id: 'reem_kufi', label: 'كوفي فرعوني', fontFamily: "'Reem Kufi', sans-serif", fontWeight: '700' },
  { id: 'amiri', label: 'نسخ أميري', fontFamily: "'Amiri', serif", fontWeight: '700' },
  { id: 'aref_ruqaa', label: 'خط الرقعة', fontFamily: "'Aref Ruqaa', serif", fontWeight: '700' },
  { id: 'lalezar', label: 'خط عريض فخم', fontFamily: "'Lalezar', sans-serif", fontWeight: '400' },
  { id: 'changa', label: 'شانجا حاد', fontFamily: "'Changa', sans-serif", fontWeight: '700' },
  { id: 'tajawal', label: 'تجول ناعم', fontFamily: "'Tajawal', sans-serif", fontWeight: '700' },
  { id: 'readex', label: 'ريدكس متوازن', fontFamily: "'Readex Pro', sans-serif", fontWeight: '700' },
];

export const NAME_FRAME_PRESETS: NameFramePreset[] = [
  { id: 'none', label: 'بدون زخرفة', prefix: '', suffix: '' },
  { id: 'crown', label: 'تاج ملكي', prefix: '👑 ', suffix: '', badgeStyle: 'gold' },
  { id: 'ankh', label: 'مفتاح فرعوني', prefix: '☥ ', suffix: ' ☥', badgeStyle: 'gold' },
  { id: 'wings', label: 'أجنحة فخمة', prefix: '꧁ ', suffix: ' ꧂', badgeStyle: 'royal' },
  { id: 'swords', label: 'سيوف', prefix: '⚔️ ', suffix: ' ⚔️', badgeStyle: 'ruby' },
  { id: 'sparkles', label: 'بريق نجوم', prefix: '✨ ', suffix: ' ✨', badgeStyle: 'gold' },
  { id: 'diamond', label: 'ألماسة', prefix: '💎 ', suffix: ' 💎', badgeStyle: 'neon' },
  { id: 'flame', label: 'لهب متقد', prefix: '🔥 ', suffix: ' 🔥', badgeStyle: 'ruby' },
  { id: 'royal_brackets', label: 'أقواس ملكية', prefix: '♛ ⟪ ', suffix: ' ⟫', badgeStyle: 'gold' },
  { id: 'moon_star', label: 'هلال ونجمة', prefix: '🌙 ', suffix: ' ⭐', badgeStyle: 'royal' },
  { id: 'hearts', label: 'قلوب', prefix: '💞 ', suffix: ' 💞', badgeStyle: 'ruby' },
  { id: 'shield', label: 'درع حامي', prefix: '🛡️ ', suffix: '', badgeStyle: 'emerald' },
  { id: 'gold_pill', label: 'برواز ذهبي مضيء', prefix: '✦ ', suffix: ' ✦', badgeStyle: 'gold' },
  { id: 'neon_pill', label: 'برواز نيون مشع', prefix: '◈ ', suffix: ' ◈', badgeStyle: 'neon' },
];

export const TEXT_COLOR_PRESETS: TextColorPreset[] = [
  { id: 'rainbow_words', value: '', label: 'ملون تلقائي (كلمة بكلمة)', swatch: 'linear-gradient(135deg,#fde047,#38bdf8,#f472b6,#4ade80)' },
  { id: 'white', value: '#ffffff', label: 'أبيض ناصع', swatch: '#ffffff' },
  { id: 'gold', value: '#fde047', label: 'ذهبي ملكي', swatch: '#fde047' },
  { id: 'sky', value: '#38bdf8', label: 'أزرق سماوي', swatch: '#38bdf8' },
  { id: 'pink', value: '#f472b6', label: 'وردي ناعم', swatch: '#f472b6' },
  { id: 'mint', value: '#4ade80', label: 'أخضر نعناعي', swatch: '#4ade80' },
  { id: 'orange', value: '#fb923c', label: 'برتقالي دافئ', swatch: '#fb923c' },
  { id: 'purple', value: '#c084fc', label: 'بنفسجي ملكي', swatch: '#c084fc' },
  { id: 'coral', value: '#f87171', label: 'أحمر مرجاني', swatch: '#f87171' },
  { id: 'teal', value: '#2dd4bf', label: 'فيروزي مشع', swatch: '#2dd4bf' },
  { id: 'silver', value: '#e2e8f0', label: 'فضي هادئ', swatch: '#e2e8f0' },
  { id: 'lime', value: '#bef264', label: 'ليموني مشرق', swatch: '#bef264' },
  {
    id: 'grad_gold',
    value: 'grad:gold',
    label: 'تدرج ذهبي متوهج',
    swatch: 'linear-gradient(110deg,#fef08a,#f59e0b,#fde047)',
    gradient: 'linear-gradient(110deg,#fef9c3 0%,#fbbf24 45%,#fde047 80%,#f59e0b 100%)',
    glowShadow: '0 0 8px rgba(251,191,36,0.45)',
  },
  {
    id: 'grad_rainbow',
    value: 'grad:rainbow',
    label: 'تدرج قوس قزح',
    swatch: 'linear-gradient(110deg,#fb7185,#fbbf24,#4ade80,#38bdf8,#c084fc)',
    gradient: 'linear-gradient(110deg,#fda4af 0%,#fde047 25%,#86efac 50%,#7dd3fc 75%,#e9d5ff 100%)',
    glowShadow: '0 0 8px rgba(168,85,247,0.35)',
  },
  {
    id: 'grad_cyber',
    value: 'grad:cyber',
    label: 'تدرج سيبر نيون',
    swatch: 'linear-gradient(110deg,#67e8f9,#38bdf8,#818cf8)',
    gradient: 'linear-gradient(110deg,#cffafe 0%,#22d3ee 50%,#a5b4fc 100%)',
    glowShadow: '0 0 8px rgba(34,211,238,0.45)',
  },
  {
    id: 'grad_fire',
    value: 'grad:fire',
    label: 'تدرج ناري متوهج',
    swatch: 'linear-gradient(110deg,#fef08a,#f97316,#ef4444)',
    gradient: 'linear-gradient(110deg,#fef08a 0%,#fb923c 50%,#fca5a5 100%)',
    glowShadow: '0 0 8px rgba(249,115,22,0.45)',
  },
  {
    id: 'grad_rose',
    value: 'grad:rose',
    label: 'تدرج وردي لؤلؤي',
    swatch: 'linear-gradient(110deg,#fff1f2,#f472b6,#c084fc)',
    gradient: 'linear-gradient(110deg,#ffe4e6 0%,#f9a8d4 50%,#d8b4fe 100%)',
    glowShadow: '0 0 8px rgba(244,114,182,0.45)',
  },
  {
    id: 'grad_emerald',
    value: 'grad:emerald',
    label: 'تدرج زمردي لامع',
    swatch: 'linear-gradient(110deg,#bbf7d0,#10b981,#2dd4bf)',
    gradient: 'linear-gradient(110deg,#dcfce7 0%,#34d399 50%,#5eead4 100%)',
    glowShadow: '0 0 8px rgba(52,211,153,0.45)',
  },
];

export function getNameThemePreset(id?: string): NameThemePreset {
  return NAME_THEME_PRESETS.find((t) => t.id === id) || NAME_THEME_PRESETS[0];
}

export function getNameFontPreset(id?: string): NameFontPreset {
  return NAME_FONT_PRESETS.find((f) => f.id === id) || NAME_FONT_PRESETS[0];
}

export function getNameFramePreset(id?: string): NameFramePreset {
  return NAME_FRAME_PRESETS.find((f) => f.id === id) || NAME_FRAME_PRESETS[0];
}

export function getTextColorPreset(value?: string): TextColorPreset | undefined {
  if (!value) return TEXT_COLOR_PRESETS[0];
  return TEXT_COLOR_PRESETS.find((t) => t.value === value);
}
