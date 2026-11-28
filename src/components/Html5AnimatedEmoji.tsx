import React, { useId } from 'react';

export interface Html5EmotionDef {
  char: string;
  label: string;
  render: () => React.ReactNode;
}

function FaceBase({
  fill = '#facc15',
  stroke = '#b45309',
}: {
  fill?: string;
  stroke?: string;
}) {
  const gradId = useId();
  return (
    <>
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor={fill} />
          <stop offset="100%" stopColor="#eab308" />
        </radialGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="27"
        fill={fill === '#facc15' ? `url(#${gradId})` : fill}
        stroke={stroke}
        strokeWidth="2.5"
      />
      <ellipse cx="23" cy="18" rx="9" ry="4" fill="#ffffff" opacity="0.35" />
    </>
  );
}

export const HTML5_ANIMATED_EMOTIONS: Html5EmotionDef[] = [
  {
    char: '😂',
    label: 'ضحكة دموع',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <path d="M16 25 Q21 19 26 25" fill="none" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M38 25 Q43 19 48 25" fill="none" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M18 35 Q32 54 46 35 Z" fill="#7f1d1d" stroke="#451a03" strokeWidth="2" />
          <path d="M21 35 Q32 40 43 35 Z" fill="#ffffff" />
          <ellipse cx="32" cy="45" rx="7" ry="4" fill="#fb7185" />
          <path d="M14 28 C9 30 8 38 14 39 C18 39 18 31 14 28 Z" fill="#38bdf8" className="html5-anim-tear" />
          <path d="M50 28 C55 30 56 38 50 39 C46 39 46 31 50 28 Z" fill="#38bdf8" className="html5-anim-tear" />
        </g>
      </svg>
    ),
  },
  {
    char: '😍',
    label: 'عيون قلوب',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <g className="html5-anim-heart">
            <path d="M21 29 C16 24 14 19 18 17 C20 16 22 18 22 20 C22 18 24 16 26 17 C30 19 28 24 21 29 Z" fill="#ef4444" />
            <path d="M43 29 C36 24 34 19 38 17 C40 16 42 18 42 20 C42 18 44 16 46 17 C50 19 48 24 43 29 Z" fill="#ef4444" />
          </g>
          <path d="M20 38 Q32 52 44 38 Z" fill="#991b1b" stroke="#451a03" strokeWidth="2" />
          <ellipse cx="32" cy="45" rx="6" ry="3" fill="#fb7185" />
        </g>
      </svg>
    ),
  },
  {
    char: '❤️',
    label: 'قلب نابض',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-heart">
          <path
            d="M32 55 C16 44 7 34 7 22 C7 13 14 8 22 8 C27 8 30 11 32 15 C34 11 37 8 42 8 C50 8 57 13 57 22 C57 34 48 44 32 55 Z"
            fill="#ef4444"
            stroke="#991b1b"
            strokeWidth="2.5"
          />
          <ellipse cx="21" cy="19" rx="5" ry="3" transform="rotate(-25 21 19)" fill="#fecaca" opacity="0.8" />
        </g>
      </svg>
    ),
  },
  {
    char: '🔥',
    label: 'نار مشتعلة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-flame">
          <path
            d="M33 6 C35 17 48 22 50 37 C51 49 42 58 32 58 C21 58 13 49 14 37 C15 27 23 22 25 14 C28 18 28 22 30 24 C30 17 31 11 33 6 Z"
            fill="#f97316"
            stroke="#c2410c"
            strokeWidth="2"
          />
          <path
            d="M32 23 C36 30 43 34 43 43 C43 50 38 55 32 55 C26 55 21 50 21 43 C21 36 27 32 32 23 Z"
            fill="#fde047"
          />
        </g>
      </svg>
    ),
  },
  {
    char: '😘',
    label: 'بوسة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <FaceBase />
          <circle cx="22" cy="26" r="3.4" fill="#451a03" />
          <path d="M36 26 Q42 22 47 26" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <path d="M29 37 Q35 39 30 42 Q35 44 29 46" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path
            d="M15 44 C10 40 9 35 12 33 C14 32 16 34 16 36 C16 34 18 32 20 33 C23 35 22 40 15 44 Z"
            fill="#ef4444"
            className="html5-anim-kiss"
          />
        </g>
      </svg>
    ),
  },
  {
    char: '🥳',
    label: 'احتفال',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <path d="M26 7 L43 16 L24 21 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2" />
          <circle cx="26" cy="7" r="3" fill="#fde047" />
          <path d="M18 28 Q22 24 26 28" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M38 28 Q42 24 46 28" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 41 Q32 46 40 41" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <circle cx="10" cy="18" r="2.8" fill="#38bdf8" className="html5-anim-heart" />
          <circle cx="53" cy="22" r="2.8" fill="#a855f7" className="html5-anim-heart" />
          <circle cx="51" cy="48" r="2.5" fill="#22c55e" className="html5-anim-heart" />
        </g>
      </svg>
    ),
  },
  {
    char: '😎',
    label: 'رايق',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <FaceBase />
          <rect x="11" y="20" width="19" height="12" rx="4" fill="#0f172a" stroke="#ffffff" strokeWidth="1.2" />
          <rect x="34" y="20" width="19" height="12" rx="4" fill="#0f172a" stroke="#ffffff" strokeWidth="1.2" />
          <line x1="30" y1="24" x2="34" y2="24" stroke="#0f172a" strokeWidth="3" />
          <line x1="15" y1="24" x2="21" y2="29" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <line x1="38" y1="24" x2="44" y2="29" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 41 Q32 48 44 39" fill="none" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '🤩',
    label: 'انبهار',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <g className="html5-anim-heart">
            <polygon points="22,16 24,22 30,22 25,26 27,32 22,28 17,32 19,26 14,22 20,22" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
            <polygon points="42,16 44,22 50,22 45,26 47,32 42,28 37,32 39,26 34,22 40,22" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
          </g>
          <path d="M18 37 Q32 53 46 37 Z" fill="#7f1d1d" stroke="#451a03" strokeWidth="2" />
          <path d="M21 37 Q32 42 43 37 Z" fill="#ffffff" />
        </g>
      </svg>
    ),
  },
  {
    char: '🥰',
    label: 'محبة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <FaceBase />
          <path d="M17 27 Q22 21 27 27" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <path d="M37 27 Q42 21 47 27" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="18" cy="34" rx="5" ry="3" fill="#fb7185" opacity="0.7" />
          <ellipse cx="46" cy="34" rx="5" ry="3" fill="#fb7185" opacity="0.7" />
          <path d="M23 39 Q32 47 41 39" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <g className="html5-anim-heart">
            <path d="M13 17 C9 13 9 9 12 8 C14 7 15 9 15 10 C15 9 16 7 18 8 C21 9 21 13 13 17 Z" fill="#ef4444" />
            <path d="M51 17 C47 13 47 9 50 8 C52 7 53 9 53 10 C53 9 54 7 56 8 C59 9 59 13 51 17 Z" fill="#ef4444" />
          </g>
        </g>
      </svg>
    ),
  },
  {
    char: '😭',
    label: 'بكاء',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-shake">
          <FaceBase />
          <rect x="17" y="25" width="7" height="29" rx="3" fill="#38bdf8" opacity="0.85" className="html5-anim-tear" />
          <rect x="40" y="25" width="7" height="29" rx="3" fill="#38bdf8" opacity="0.85" className="html5-anim-tear" />
          <path d="M16 24 L26 24" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M38 24 L48 24" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="32" cy="44" rx="8" ry="6" fill="#7f1d1d" stroke="#451a03" strokeWidth="2" />
        </g>
      </svg>
    ),
  },
  {
    char: '😡',
    label: 'غاضب',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-shake">
          <FaceBase fill="#ef4444" stroke="#7f1d1d" />
          <path d="M15 21 L27 26" stroke="#450a0a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M49 21 L37 26" stroke="#450a0a" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="21" cy="30" r="3.2" fill="#450a0a" />
          <circle cx="43" cy="30" r="3.2" fill="#450a0a" />
          <path d="M22 46 Q32 38 42 46" fill="none" stroke="#450a0a" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '😜',
    label: 'غمزة ولسان',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <circle cx="22" cy="25" r="3.5" fill="#451a03" />
          <path d="M36 25 Q42 20 47 26" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <path d="M19 37 Q32 49 45 37 Z" fill="#7f1d1d" stroke="#451a03" strokeWidth="2" />
          <path d="M28 41 C28 53 38 53 38 41 Z" fill="#fb7185" stroke="#9d174d" strokeWidth="1.5" />
        </g>
      </svg>
    ),
  },
  {
    char: '😇',
    label: 'ملاك',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <FaceBase />
          <ellipse cx="32" cy="9" rx="19" ry="5" fill="none" stroke="#38bdf8" strokeWidth="3.5" className="html5-anim-heart" />
          <path d="M17 28 Q22 22 27 28" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <path d="M37 28 Q42 22 47 28" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 39 Q32 47 42 39" fill="none" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '😈',
    label: 'مشاغب',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <path d="M14 14 L22 22 L12 24 Z" fill="#9333ea" />
          <path d="M50 14 L42 22 L52 24 Z" fill="#9333ea" />
          <FaceBase fill="#a855f7" stroke="#581c87" />
          <path d="M17 24 L27 28" stroke="#2e1065" strokeWidth="3" strokeLinecap="round" />
          <path d="M47 24 L37 28" stroke="#2e1065" strokeWidth="3" strokeLinecap="round" />
          <circle cx="22" cy="31" r="2.8" fill="#fef08a" />
          <circle cx="42" cy="31" r="2.8" fill="#fef08a" />
          <path d="M20 40 Q32 49 44 40" fill="none" stroke="#2e1065" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '👑',
    label: 'تاج ملكي',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <path
            d="M8 48 L12 20 L24 33 L32 14 L40 33 L52 20 L56 48 Z"
            fill="#facc15"
            stroke="#b45309"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="9" y="47" width="46" height="7" rx="3" fill="#eab308" stroke="#b45309" strokeWidth="2" />
          <circle cx="32" cy="14" r="4" fill="#ef4444" className="html5-anim-heart" />
          <circle cx="12" cy="20" r="3.5" fill="#38bdf8" />
          <circle cx="52" cy="20" r="3.5" fill="#38bdf8" />
          <circle cx="32" cy="39" r="3.5" fill="#2563eb" />
        </g>
      </svg>
    ),
  },
  {
    char: '🎉',
    label: 'تهنئة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <path d="M12 52 L24 22 L42 40 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2.2" />
          <line x1="18" y1="36" x2="31" y2="45" stroke="#fde047" strokeWidth="3" />
          <circle cx="38" cy="14" r="3.5" fill="#ec4899" className="html5-anim-heart" />
          <circle cx="51" cy="22" r="3" fill="#38bdf8" className="html5-anim-heart" />
          <circle cx="48" cy="36" r="3" fill="#22c55e" className="html5-anim-heart" />
          <path d="M29 14 Q36 8 42 18" fill="none" stroke="#a855f7" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '✨',
    label: 'بريق',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-heart">
          <path d="M32 6 L37 25 L56 30 L37 35 L32 54 L27 35 L8 30 L27 25 Z" fill="#fde047" stroke="#eab308" strokeWidth="2" />
          <path d="M15 10 L17 16 L23 18 L17 20 L15 26 L13 20 L7 18 L13 16 Z" fill="#a5f3fc" />
          <path d="M50 40 L52 46 L58 48 L52 50 L50 56 L48 50 L42 48 L48 46 Z" fill="#f9a8d4" />
        </g>
      </svg>
    ),
  },
  {
    char: '🌹',
    label: 'وردة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <path d="M32 34 L32 58" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 46 Q44 40 46 48 Q38 52 32 46 Z" fill="#22c55e" />
          <path d="M32 42 Q20 36 18 44 Q26 48 32 42 Z" fill="#22c55e" />
          <path d="M20 20 C20 11 44 11 44 20 C44 31 37 36 32 36 C27 36 20 31 20 20 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="2" />
          <path d="M25 18 Q32 26 39 18" fill="none" stroke="#fda4af" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '👏',
    label: 'تصفيق',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-clap">
          <path d="M16 38 L24 14 Q28 12 30 18 L28 30 L38 14 Q42 13 43 19 L36 33 L46 21 Q50 21 49 27 L38 48 Q28 56 18 48 Z" fill="#fcd34d" stroke="#b45309" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="12" y1="14" x2="18" y2="20" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
          <line x1="50" y1="10" x2="46" y2="17" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '💎',
    label: 'ألماس',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <polygon points="18,12 46,12 58,26 32,54 6,26" fill="#38bdf8" stroke="#0284c7" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="18,12 46,12 40,26 24,26" fill="#bae6fd" />
          <polygon points="24,26 40,26 32,54" fill="#0ea5e9" />
          <line x1="6" y1="26" x2="58" y2="26" stroke="#e0f2fe" strokeWidth="2" />
        </g>
      </svg>
    ),
  },
  {
    char: '⭐',
    label: 'نجمة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-spin">
          <polygon
            points="32,6 39,23 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,23"
            fill="#facc15"
            stroke="#b45309"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    ),
  },
  {
    char: '🚀',
    label: 'صاروخ',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-rocket">
          <path d="M18 46 Q10 50 12 56 Q20 56 22 48 Z" fill="#f97316" className="html5-anim-flame" />
          <path d="M22 42 C24 26 36 12 52 10 C50 26 36 38 22 42 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="2.2" />
          <circle cx="38" cy="24" r="5" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
          <path d="M22 32 L12 36 L18 42 Z" fill="#ef4444" />
          <path d="M32 42 L28 52 L22 46 Z" fill="#ef4444" />
        </g>
      </svg>
    ),
  },
  {
    char: '💯',
    label: 'مئة بالمئة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-heart">
          <text x="32" y="38" textAnchor="middle" fontSize="28" fontWeight="900" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2">100</text>
          <path d="M12 46 L52 44" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <path d="M16 53 L48 51" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '💔',
    label: 'قلب مجروح',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-shake">
          <path
            d="M32 55 C16 44 7 34 7 22 C7 13 14 8 22 8 C27 8 30 11 32 15 C34 11 37 8 42 8 C50 8 57 13 57 22 C57 34 48 44 32 55 Z"
            fill="#e11d48"
            stroke="#881337"
            strokeWidth="2.5"
          />
          <polyline points="32,14 27,25 36,33 29,43 32,54" fill="none" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '🎵',
    label: 'موسيقى',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <path d="M24 44 L24 14 L50 10 L50 40" fill="none" stroke="#a855f7" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="24" y1="22" x2="50" y2="18" stroke="#ec4899" strokeWidth="4" />
          <ellipse cx="19" cy="46" rx="8" ry="6" fill="#ec4899" />
          <ellipse cx="45" cy="42" rx="8" ry="6" fill="#a855f7" />
        </g>
      </svg>
    ),
  },
  {
    char: '🦋',
    label: 'فراشة',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-clap">
          <path d="M31 28 C18 8 6 14 8 28 C10 38 22 36 31 32 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
          <path d="M33 28 C46 8 58 14 56 28 C54 38 42 36 33 32 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
          <path d="M31 34 C18 38 14 52 24 54 C30 55 31 44 31 34 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="2" />
          <path d="M33 34 C46 38 50 52 40 54 C34 55 33 44 33 34 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="2" />
          <rect x="30" y="20" width="4" height="28" rx="2" fill="#1e293b" />
        </g>
      </svg>
    ),
  },
  {
    char: '⚡',
    label: 'برق',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-heart">
          <polygon points="36,6 14,35 30,35 26,58 50,27 34,27" fill="#fde047" stroke="#ca8a04" strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      </svg>
    ),
  },
  {
    char: '👻',
    label: 'شبح لطيف',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-float">
          <path d="M14 52 L14 28 C14 14 22 8 32 8 C42 8 50 14 50 28 L50 52 L42 46 L35 52 L29 46 L22 52 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="24" cy="26" r="3.5" fill="#0f172a" />
          <circle cx="40" cy="26" r="3.5" fill="#0f172a" />
          <ellipse cx="32" cy="36" rx="4.5" ry="5.5" fill="#fb7185" />
        </g>
      </svg>
    ),
  },
  {
    char: '🤗',
    label: 'حضن',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-bounce">
          <FaceBase />
          <path d="M18 26 Q22 21 26 26" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M38 26 Q42 21 46 26" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M23 36 Q32 43 41 36" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 42 C10 34 20 34 22 44 L18 52 L10 48 Z" fill="#fde047" stroke="#b45309" strokeWidth="2" />
          <path d="M54 42 C54 34 44 34 42 44 L46 52 L54 48 Z" fill="#fde047" stroke="#b45309" strokeWidth="2" />
        </g>
      </svg>
    ),
  },
  {
    char: '🫶',
    label: 'قلب باليد',
    render: () => (
      <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
        <g className="html5-anim-heart">
          <path d="M32 52 C18 42 11 33 11 23 C11 16 17 11 23 11 C27 11 30 14 32 18 C34 14 37 11 41 11 C47 11 53 16 53 23 C53 33 46 42 32 52 Z" fill="#fcd34d" stroke="#b45309" strokeWidth="2.5" />
          <path d="M32 43 C24 37 19 31 19 25 C19 21 22 18 26 18 C29 18 31 20 32 22 C33 20 35 18 38 18 C42 18 45 21 45 25 C45 31 40 37 32 43 Z" fill="#ef4444" />
        </g>
      </svg>
    ),
  },
];

function stripVariationSelector(val: string): string {
  return val.replace(/\uFE0F/g, '');
}

const EMOTION_BY_NORMALIZED_CHAR = new Map<string, Html5EmotionDef>();
for (const def of HTML5_ANIMATED_EMOTIONS) {
  EMOTION_BY_NORMALIZED_CHAR.set(def.char, def);
  EMOTION_BY_NORMALIZED_CHAR.set(stripVariationSelector(def.char), def);
}

const ALL_PATTERNS = Array.from(EMOTION_BY_NORMALIZED_CHAR.keys())
  .sort((a, b) => b.length - a.length)
  .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const EMOJI_SPLIT_REGEX = new RegExp(`(${ALL_PATTERNS.join('|')})`, 'g');

export function findHtml5Emotion(char: string): Html5EmotionDef | undefined {
  return (
    EMOTION_BY_NORMALIZED_CHAR.get(char) ||
    EMOTION_BY_NORMALIZED_CHAR.get(stripVariationSelector(char))
  );
}

export function splitByHtml5Emotions(
  text: string
): Array<{ kind: 'text'; value: string } | { kind: 'emotion'; def: Html5EmotionDef }> {
  if (!text) return [];
  const parts = text.split(EMOJI_SPLIT_REGEX);
  const result: Array<{ kind: 'text'; value: string } | { kind: 'emotion'; def: Html5EmotionDef }> =
    [];
  for (const part of parts) {
    if (!part) continue;
    const def = findHtml5Emotion(part);
    if (def) {
      result.push({ kind: 'emotion', def });
    } else {
      result.push({ kind: 'text', value: part });
    }
  }
  return result;
}

export function isEmojiOnlyText(text: string): boolean {
  const segments = splitByHtml5Emotions(text.trim());
  if (segments.length === 0) return false;
  let emotionCount = 0;
  for (const seg of segments) {
    if (seg.kind === 'text' && seg.value.trim().length > 0) return false;
    if (seg.kind === 'emotion') emotionCount++;
  }
  return emotionCount > 0 && emotionCount <= 4;
}

interface Html5AnimatedEmojiProps {
  char: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Html5AnimatedEmoji: React.FC<Html5AnimatedEmojiProps> = ({ char, size = 'md' }) => {
  const def = findHtml5Emotion(char);
  const sizeClass =
    size === 'lg'
      ? 'w-11 h-11 mx-0.5'
      : size === 'sm'
        ? 'w-5 h-5'
        : 'w-7 h-7 mx-0.5';

  if (!def) {
    return <span className="inline-block align-middle">{char}</span>;
  }

  return (
    <span
      role="img"
      aria-label={def.label}
      title={def.label}
      className={`inline-flex items-center justify-center align-middle select-none shrink-0 ${sizeClass}`}
    >
      {def.render()}
    </span>
  );
};
