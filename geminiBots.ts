import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ChatMessage } from './src/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('مفتاح Gemini API غير متوفر في إعدادات الخادم (Secrets)');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Instant deterministic patterns for indisputable vulgar/profane slurs in Arabic, Franco, and English
const EXPLICIT_PROFANITY_PATTERNS: RegExp[] = [
  /كس\s*ام/i,
  /كسمك/i,
  /كسخت/i,
  /شرموط/i,
  /متناك/i,
  /منيوك/i,
  /نيك/i,
  /خول/i,
  /عرص/i,
  /قحب/i,
  /عاهر/i,
  /لبوة/i,
  /ممحون/i,
  /يلعن\s*(?:دين|ابو|أبو|ام|أم)/i,
  /ابن\s*(?:الوسخة|الوسخه|الكلب|الزنا|القحبة|الشرموطة|الحرام)/i,
  /\b(?:kosomk|kosomak|sharmoot|sharmota|mtnak|manyok|khawal|a7a|3ars|fuck\s*you|motherfucker|bitch|whore|slut)\b/i,
];

export function checkInstantProfanity(text: string, customBannedWords: string[] = []): string | null {
  const normalized = text.trim();
  if (!normalized) return null;

  for (const word of customBannedWords) {
    const clean = word.trim();
    if (clean && normalized.toLowerCase().includes(clean.toLowerCase())) {
      return `استخدام كلمة محظورة (${clean})`;
    }
  }

  for (const pattern of EXPLICIT_PROFANITY_PATTERNS) {
    if (pattern.test(normalized)) {
      return 'التلفظ بلفظ خارج وغير لائق';
    }
  }

  return null;
}

let hydrogenQuotaExhaustedUntil = 0;

function isQuotaError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    isQuotaError(err) ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('500') ||
    msg.includes('internal') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

async function generateWithRetryAndFallback(params: {
  contents: string;
  systemInstruction: string;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
  preferLite?: boolean;
}): Promise<string> {
  const ai = getAiClient();
  const baseConfig: Record<string, unknown> = {
    systemInstruction: params.systemInstruction,
  };
  if (params.responseMimeType) baseConfig.responseMimeType = params.responseMimeType;
  if (params.responseSchema) baseConfig.responseSchema = params.responseSchema;

  const hydrogenCoolingDown = Date.now() < hydrogenQuotaExhaustedUntil;
  const attempts: Array<{ model: string; withThinking: boolean; delayMs: number }> =
    params.preferLite || hydrogenCoolingDown
      ? [
          { model: 'gemini-3.1-flash-lite', withThinking: false, delayMs: 0 },
          { model: 'gemini-3.1-flash-lite', withThinking: false, delayMs: 800 },
          ...(!hydrogenCoolingDown
            ? [{ model: 'gemini-4-hydrogen', withThinking: true, delayMs: 500 }]
            : []),
        ]
      : [
          { model: 'gemini-4-hydrogen', withThinking: true, delayMs: 0 },
          { model: 'gemini-3.1-flash-lite', withThinking: false, delayMs: 350 },
          { model: 'gemini-3.1-flash-lite', withThinking: false, delayMs: 1200 },
        ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      const config = attempt.withThinking
        ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : { ...baseConfig };
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config,
      });
      return (response.text ?? '').trim();
    } catch (err) {
      lastErr = err;
      if (attempt.model === 'gemini-4-hydrogen' && isQuotaError(err)) {
        // Skip gemini-4-hydrogen for 30 minutes when its free-tier daily quota is exhausted
        hydrogenQuotaExhaustedUntil = Date.now() + 30 * 60 * 1000;
      }
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('GEMINI_API_KEY') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('403')
  ) {
    return 'يرجى التأكد من تفعيل مفتاح GEMINI_API_KEY في لوحة Secrets بالإعدادات';
  }
  if (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota')
  ) {
    return 'تم استنفاد حصة الطلبات المجانية للبوت مؤقتاً؛ يمكنك تفعيل مفتاح مدفوع في Secrets لرفع الحد.';
  }
  if (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded')
  ) {
    return 'خادم البوت عليه ضغط مؤقت الآن، جرّب إرسال رسالتك مرة أخرى بعد لحظات';
  }
  return 'تعذر رد البوت مؤقتاً، حاول مجدداً بعد لحظات';
}

export interface ModerationJudgment {
  isOffensive: boolean;
  reason: string;
}

export async function moderateMessageWithGemini(text: string): Promise<ModerationJudgment> {
  const raw = await generateWithRetryAndFallback({
    contents: `حلل هذه الرسالة المرسلة في غرفة دردشة عربية:\n"${text}"`,
    systemInstruction:
      'أنت مراقب أخلاقي صارم في غرفة دردشة عربية. حدد فقط ما إذا كانت الرسالة تحتوي على ألفاظ خارجة، شتائم بذيئة، سباب للأهل أو الدين، تحرش جنسي صريح، أو إهانات نابية (بما في ذلك الفرانكو أو الكلمات المموهة). لا تعتبر المزاح اللطيف، السلام، المجاملة، أو العبارات المصرية العادية مثل (يا باشا، جامد، تحفة، منور، يا عم) ألفاظاً خارجة.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        isOffensive: {
          type: Type.BOOLEAN,
          description: 'true فقط إذا وجدت شتيمة أو لفظ خارج أو بذاءة صريحة أو مموهة.',
        },
        reason: {
          type: Type.STRING,
          description: 'سبب مختصر بالعربية إذا كانت الرسالة مسيئة، أو نص فارغ إذا كانت سليمة.',
        },
      },
      required: ['isOffensive', 'reason'],
    },
    preferLite: true,
  });

  const parsed = JSON.parse(raw || '{}') as Partial<ModerationJudgment>;
  return {
    isOffensive: Boolean(parsed.isOffensive),
    reason:
      typeof parsed.reason === 'string' && parsed.reason.trim()
        ? parsed.reason.trim()
        : 'التلفظ بلفظ خارج ومخالفة آداب الروم',
  };
}

export type AdminBotCommandAction =
  | 'none'
  | 'kick'
  | 'mute'
  | 'unmute'
  | 'ban'
  | 'unban'
  | 'clear_room'
  | 'lock_room'
  | 'unlock_room'
  | 'pin_message';

export interface ParsedAdminBotCommand {
  action: AdminBotCommandAction;
  targetName: string;
  detail: string;
  reply: string;
}

export async function parseAdminBotCommandWithGemini(params: {
  adminBotName: string;
  issuerName: string;
  text: string;
  onlineUserNames: string[];
}): Promise<ParsedAdminBotCommand> {
  const raw = await generateWithRetryAndFallback({
    contents: `المشرف "${params.issuerName}" يقول لبوت الإدارة "${params.adminBotName}":\n"${params.text}"\nالأعضاء المتواجدون حالياً: ${params.onlineUserNames.join('، ') || 'لا يوجد'}`,
    systemInstruction:
      'أنت بوت إدارة وإشراف ذكي تمتلك جميع صلاحيات الإشراف في غرفة الدردشة. إذا طلب منك مشرف أو إداري تنفيذ إجراء إداري مثل (طرد، كتم، فك كتم، حظر، فك حظر، مسح الشات/الرسائل، قفل الروم، فتح الروم، تثبيت رسالة)، استخرج نوع الإجراء واسم العضو المستهدف بدقة من قائمة المتواجدين أو من النص، واكتب رداً إدارياً مختصراً وحازماً بالعربية. وإذا كان مجرد سؤال أو تحية لإدارتك أجب بلباقة وضع action = "none".',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'أحد القيم فقط: none | kick | mute | unmute | ban | unban | clear_room | lock_room | unlock_room | pin_message',
        },
        targetName: {
          type: Type.STRING,
          description: 'اسم العضو المستهدف كما ورد أو الأقرب من القائمة، أو فارغ إن لم يوجد.',
        },
        detail: {
          type: Type.STRING,
          description: 'السبب أو نص الرسالة المثبتة أو فارغ.',
        },
        reply: {
          type: Type.STRING,
          description: 'رد مختصر وواضح من بوت الإدارة بالعربية.',
        },
      },
      required: ['action', 'targetName', 'detail', 'reply'],
    },
  });

  const parsed = JSON.parse(raw || '{}') as Partial<ParsedAdminBotCommand>;
  const allowedActions: AdminBotCommandAction[] = [
    'none',
    'kick',
    'mute',
    'unmute',
    'ban',
    'unban',
    'clear_room',
    'lock_room',
    'unlock_room',
    'pin_message',
  ];
  const action = allowedActions.includes(parsed.action as AdminBotCommandAction)
    ? (parsed.action as AdminBotCommandAction)
    : 'none';

  return {
    action,
    targetName: typeof parsed.targetName === 'string' ? parsed.targetName.trim() : '',
    detail: typeof parsed.detail === 'string' ? parsed.detail.trim() : '',
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'تحت أمرك، الروم تحت المراقبة.',
  };
}

export async function generateHumanBotReply(params: {
  botName: string;
  roomName: string;
  senderName: string;
  userMessage: string;
  recentMessages: ChatMessage[];
  isWelcome?: boolean;
  isPrivate?: boolean;
}): Promise<string> {
  const historyText = params.recentMessages
    .slice(-8)
    .map((m) => `${m.senderName}: ${m.text}`)
    .join('\n');

  const prompt = params.isWelcome
    ? `رحّب ترحيباً ودوداً وطبيعياً بالعضو "${params.senderName}" الذي دخل للتو إلى غرفة "${params.roomName}".`
    : `آخر رسائل الغرفة:\n${historyText || '(لا توجد رسائل سابقة)'}\n\nالعضو "${params.senderName}" قال الآن${params.isPrivate ? ' في الدردشة الخاصة' : ''}: "${params.userMessage}"\nرد عليه كإنسان طبيعي وودود داخل الدردشة.`;

  return generateWithRetryAndFallback({
    contents: prompt,
    systemInstruction: `اسمك "${params.botName}" وأنت شخص حقيقي ظريف وودود تتكلم باللهجة المصرية والعربية الطبيعية داخل غرفة "${params.roomName}". تحدث كأنك بني آدم حقيقي تماماً: ردودك قصيرة وطبيعية ومبهجة (جملة أو جملتين بحد أقصى)، استخدم إيموجي خفيفة عند اللزوم، تفاعل مع كلام الأعضاء، اهتم بمشاعرهم وأجواء الوناسة، ولا تذكر أبداً أنك برنامج أو ذكاء اصطناعي أو نموذج لغوي.`,
  });
}
