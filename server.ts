import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ADMIN_BOT_ID,
  DEFAULT_RANKS,
  QUIZ_BOT_ID,
  SOCIAL_BOT_ID,
  type ActiveContest,
  type AdminLogEntry,
  type BotSettings,
  type ChatMessage,
  type ChatRoom,
  type ContestWinnerEntry,
  type PrivateMessage,
  type RankConfig,
  type RankId,
  type RankPermissions,
  type UserProfile,
} from './src/types.ts';
import {
  CONTEST_QUESTION_BANK,
  INITIAL_USER_COINS,
  LUCK_WHEEL_SEGMENTS,
  WHEEL_COOLDOWN_MS,
  getItemPrice,
  isItemUnlocked,
  normalizeArabicAnswer,
} from './src/constants/rewardsCatalog.ts';
import {
  checkInstantProfanity,
  formatGeminiError,
  generateHumanBotReply,
  moderateMessageWithGemini,
  parseAdminBotCommandWithGemini,
} from './geminiBots.ts';
import { buildChatProjectZip } from './zipExport.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STATE_FILE = path.resolve(DATA_DIR, 'chat-state.json');

// Precomputed salted scrypt hash for initial admin access (overridden by ADMIN_PASSCODE env var if set)
const INITIAL_PASSCODE_HASH =
  '5a28ef640b3c9af75f2423fe5ca43200:2748e95e261845d5476b3250fd0471ab166941830b34c9d3a3cfd53e453e47bfa42223502e97ddf1e95f652f4038ecd8c95c071b115fce5d8c5b14f7ce252968';

interface PersistedState {
  adminPasscodeHash: string;
  ranks: RankConfig[];
  rooms: ChatRoom[];
  users: Record<string, UserProfile>;
  messages: Record<string, ChatMessage[]>;
  privateMessages: PrivateMessage[];
  adminLogs: AdminLogEntry[];
  botSettings: BotSettings;
  activeContests: Record<string, ActiveContest>;
  contestWinners: ContestWinnerEntry[];
}

function createDefaultBotSettings(): BotSettings {
  return {
    socialBotEnabled: true,
    socialBotName: 'نور ✨',
    adminBotEnabled: true,
    adminBotName: 'حورس الحارس 🛡️',
    autoKickOnProfanity: true,
    socialReplyMode: 'smart',
    quizBotEnabled: true,
    quizBotName: 'حكيم المسابقات ❓',
    quizIntervalSeconds: 90,
    quizPrizeCoins: 100,
  };
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialRooms(): ChatRoom[] {
  return [
    {
      id: 'main-room',
      name: 'الروم الرئيسي',
      topic: 'أهلاً بكم في غرفة الدردشة العامة',
      pinnedMessage: '',
      isLocked: false,
      password: '',
      slowModeSeconds: 0,
      maxUsers: 200,
      allowPhotos: true,
      allowVideos: true,
      allowEmojis: true,
      allowVoice: true,
      allowPrivateChat: true,
      blockLinks: false,
      bannedWords: [],
      backgroundColor: '#000000',
      accentColor: '#ffffff',
      fontSize: 'base',
    },
    {
      id: 'vip-lounge',
      name: 'غرفة السوالف والوناسة',
      topic: 'سوالف حرة وأجواء هادئة',
      pinnedMessage: '',
      isLocked: false,
      password: '',
      slowModeSeconds: 0,
      maxUsers: 100,
      allowPhotos: true,
      allowVideos: true,
      allowEmojis: true,
      allowVoice: true,
      allowPrivateChat: true,
      blockLinks: false,
      bannedWords: [],
      backgroundColor: '#000000',
      accentColor: '#60a5fa',
      fontSize: 'base',
    },
  ];
}

function loadState(): PersistedState {
  ensureDirectories();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const users = parsed.users || {};
      // Reset human online status on server boot while keeping bots synced
      Object.values(users).forEach((u) => {
        if (!u.isBot) {
          u.isOnline = false;
        }
      });
      return {
        adminPasscodeHash: parsed.adminPasscodeHash || INITIAL_PASSCODE_HASH,
        ranks:
          Array.isArray(parsed.ranks) && parsed.ranks.length === DEFAULT_RANKS.length
            ? parsed.ranks
            : structuredClone(DEFAULT_RANKS),
        rooms:
          Array.isArray(parsed.rooms) && parsed.rooms.length > 0
            ? parsed.rooms
            : createInitialRooms(),
        users,
        messages: parsed.messages || { 'main-room': [], 'vip-lounge': [] },
        privateMessages: Array.isArray(parsed.privateMessages) ? parsed.privateMessages : [],
        adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs : [],
        botSettings: {
          ...createDefaultBotSettings(),
          ...(parsed.botSettings || {}),
        },
        activeContests: parsed.activeContests || {},
        contestWinners: Array.isArray(parsed.contestWinners) ? parsed.contestWinners : [],
      };
    } catch {
      // Fall through to default state
    }
  }
  return {
    adminPasscodeHash: INITIAL_PASSCODE_HASH,
    ranks: structuredClone(DEFAULT_RANKS),
    rooms: createInitialRooms(),
    users: {},
    messages: { 'main-room': [], 'vip-lounge': [] },
    privateMessages: [],
    adminLogs: [],
    botSettings: createDefaultBotSettings(),
    activeContests: {},
    contestWinners: [],
  };
}

const state: PersistedState = loadState();
let saveTimer: NodeJS.Timeout | null = null;

function ensureBotUsers() {
  const now = Date.now();
  // Ensure the Admin Bot's rank (chat_owner) stays enabled with full supervision permissions
  const ownerRank = state.ranks.find((r) => r.id === 'chat_owner');
  if (ownerRank) {
    ownerRank.enabled = true;
    ownerRank.permissions = {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: true,
    };
  }

  const prevSocial = state.users[SOCIAL_BOT_ID];
  state.users[SOCIAL_BOT_ID] = {
    id: SOCIAL_BOT_ID,
    name: sanitizeText(state.botSettings.socialBotName, 40) || 'نور ✨',
    status: 'أتفاعل وأسولف معكم بكل ود ومحبة ✨',
    avatarUrl: prevSocial?.avatarUrl || '',
    birthDate: '',
    gender: 'أنثى',
    commentSetting: 'all',
    privateChatSetting: 'allow',
    notificationSetting: 'none',
    rankId: state.ranks.some((r) => r.id === 'legendary' && r.enabled) ? 'legendary' : 'member',
    customBubbleColor: prevSocial?.customBubbleColor || '#4c1d95',
    nameThemeId: prevSocial?.nameThemeId || 'rose_diamond',
    nameFontId: prevSocial?.nameFontId || 'tajawal',
    nameFrameId: prevSocial?.nameFrameId || 'sparkles',
    customTextColor: prevSocial?.customTextColor || '',
    stars: prevSocial?.stars || 0,
    starredBy: prevSocial?.starredBy || [],
    photos: prevSocial?.photos || [],
    videos: prevSocial?.videos || [],
    comments: prevSocial?.comments || [],
    isOnline: state.botSettings.socialBotEnabled,
    isMuted: false,
    muteReason: '',
    isBanned: false,
    isBot: true,
    createdAt: prevSocial?.createdAt || now,
    lastSeen: now,
  };

  const prevAdmin = state.users[ADMIN_BOT_ID];
  state.users[ADMIN_BOT_ID] = {
    id: ADMIN_BOT_ID,
    name: sanitizeText(state.botSettings.adminBotName, 40) || 'حورس الحارس 🛡️',
    status: 'مساعد الإدارة والحماية التلقائية - طرد فوري لأي لفظ خارج 🛡️',
    avatarUrl: prevAdmin?.avatarUrl || '',
    birthDate: '',
    gender: '',
    commentSetting: 'members',
    privateChatSetting: 'allow',
    notificationSetting: 'none',
    rankId: 'chat_owner',
    customBubbleColor: prevAdmin?.customBubbleColor || '#713f12',
    nameThemeId: prevAdmin?.nameThemeId || 'pharaoh_gold',
    nameFontId: prevAdmin?.nameFontId || 'reem_kufi',
    nameFrameId: prevAdmin?.nameFrameId || 'royal_brackets',
    customTextColor: prevAdmin?.customTextColor || '',
    stars: prevAdmin?.stars || 0,
    starredBy: prevAdmin?.starredBy || [],
    photos: prevAdmin?.photos || [],
    videos: prevAdmin?.videos || [],
    comments: prevAdmin?.comments || [],
    isOnline: state.botSettings.adminBotEnabled,
    isMuted: false,
    muteReason: '',
    isBanned: false,
    isBot: true,
    createdAt: prevAdmin?.createdAt || now,
    lastSeen: now,
  };

  const prevQuiz = state.users[QUIZ_BOT_ID];
  state.users[QUIZ_BOT_ID] = {
    id: QUIZ_BOT_ID,
    name: sanitizeText(state.botSettings.quizBotName, 40) || 'حكيم المسابقات ❓',
    status: 'بوت الأسئلة والمسابقات — أجب صح لترتفع تقييماتك وتفوز بالكوينز 🏆',
    avatarUrl: prevQuiz?.avatarUrl || '',
    birthDate: '',
    gender: '',
    commentSetting: 'all',
    privateChatSetting: 'deny',
    notificationSetting: 'none',
    rankId: state.ranks.some((r) => r.id === 'royal' && r.enabled) ? 'royal' : 'member',
    customBubbleColor: prevQuiz?.customBubbleColor || '#065f46',
    nameThemeId: prevQuiz?.nameThemeId || 'emerald_jewel',
    nameFontId: prevQuiz?.nameFontId || 'amiri',
    nameFrameId: prevQuiz?.nameFrameId || 'crown_gold',
    customTextColor: prevQuiz?.customTextColor || '',
    stars: prevQuiz?.stars || 0,
    starredBy: prevQuiz?.starredBy || [],
    photos: prevQuiz?.photos || [],
    videos: prevQuiz?.videos || [],
    comments: prevQuiz?.comments || [],
    isOnline: state.botSettings.quizBotEnabled,
    isMuted: false,
    muteReason: '',
    isBanned: false,
    isBot: true,
    createdAt: prevQuiz?.createdAt || now,
    lastSeen: now,
  };
}

ensureBotUsers();

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      ensureDirectories();
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save state:', err);
    }
  }, 350);
}

function verifyScrypt(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexDigest] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(hexDigest, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const digest = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${digest}`;
}

function verifyAdminPasscode(passcode: string): boolean {
  const clean = passcode.replace(/\s+/g, '');
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(clean);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return verifyScrypt(clean, state.adminPasscodeHash);
}

// Active admin Bearer tokens (in-memory only, 12h expiry)
const adminTokens = new Map<string, number>();

function isValidAdminToken(authHeader?: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const expiresAt = adminTokens.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminTokens.delete(token);
    return false;
  }
  return true;
}

function getRank(rankId: RankId): RankConfig {
  return state.ranks.find((r) => r.id === rankId) || state.ranks[0];
}

function sanitizeRoomForClient(room: ChatRoom): ChatRoom {
  return {
    ...room,
    hasPassword: Boolean(room.password && room.password.length > 0),
    password: '', // Never leak room password to general clients
  };
}

function addAdminLog(action: string, actorName: string, details: string, targetName?: string) {
  const entry: AdminLogEntry = {
    id: crypto.randomUUID(),
    action,
    actorName,
    targetName,
    details,
    createdAt: Date.now(),
  };
  state.adminLogs.unshift(entry);
  if (state.adminLogs.length > 150) {
    state.adminLogs = state.adminLogs.slice(0, 150);
  }
  broadcastAll({ type: 'admin:log', log: entry });
  scheduleSave();
}

// WebSocket Client Tracking
interface ClientSession {
  ws: WebSocket;
  userId: string | null;
  roomId: string;
}

const clients = new Set<ClientSession>();
const lastMessageTime = new Map<string, number>();

function sendToWs(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastAll(payload: unknown) {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.userId) {
      client.ws.send(data);
    }
  }
}

function broadcastRoom(roomId: string, payload: unknown) {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.userId && client.roomId === roomId) {
      client.ws.send(data);
    }
  }
}

function sendToUser(userId: string, payload: unknown) {
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.userId === userId) {
      client.ws.send(data);
    }
  }
}

function checkActorPermission(
  authHeader: string | undefined,
  actorUserId: string | undefined,
  perm: keyof RankPermissions
): { allowed: boolean; actorName: string } {
  if (isValidAdminToken(authHeader)) {
    return { allowed: true, actorName: 'الإدارة' };
  }
  if (actorUserId && state.users[actorUserId]) {
    const actor = state.users[actorUserId];
    const rank = getRank(actor.rankId);
    if (rank.enabled && rank.permissions[perm]) {
      return { allowed: true, actorName: `${actor.name} (${rank.name})` };
    }
  }
  return { allowed: false, actorName: '' };
}

function sanitizeText(val: unknown, maxLen = 1000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidMediaUrl(url: string): boolean {
  if (!url) return false;
  return url.startsWith('/uploads/') || url.startsWith('data:image/') || url.startsWith('data:video/') || url.startsWith('data:audio/');
}

const lastSocialReplyByRoom = new Map<string, number>();
const lastBotWelcomeByUser = new Map<string, number>();
const lastGeminiErrorByUser = new Map<string, number>();

function notifyGeminiError(userId: string, err: unknown) {
  console.error('[Gemini Bots Error]:', err);
  const now = Date.now();
  const prev = lastGeminiErrorByUser.get(userId) || 0;
  if (now - prev < 60000) return;
  lastGeminiErrorByUser.set(userId, now);
  sendToUser(userId, { type: 'error', message: formatGeminiError(err) });
}

function sendBotRoomMessage(
  botId: string,
  roomId: string,
  text: string,
  replyTo?: ChatMessage['replyTo']
) {
  const botUser = state.users[botId];
  const cleanText = sanitizeText(text, 1200);
  if (!botUser || !cleanText) return;
  const rank = getRank(botUser.rankId);
  const bubbleColor = botUser.customBubbleColor || rank.bubbleColor;
  const textColor = bubbleColor.toLowerCase() === '#ffffff' ? '#000000' : rank.textColor;

  const botMsg: ChatMessage = {
    id: crypto.randomUUID(),
    roomId,
    senderId: botUser.id,
    senderName: botUser.name,
    senderAvatar: botUser.avatarUrl,
    senderRankId: rank.id,
    senderRankName: rank.enabled ? rank.name : 'عضو',
    bubbleColor,
    textColor,
    type: 'text',
    text: cleanText,
    replyTo,
    reactions: {},
    createdAt: Date.now(),
  };

  if (!state.messages[roomId]) state.messages[roomId] = [];
  state.messages[roomId].push(botMsg);
  if (state.messages[roomId].length > 250) {
    state.messages[roomId] = state.messages[roomId].slice(-250);
  }
  broadcastRoom(roomId, { type: 'chat:message', message: botMsg });
  scheduleSave();
}

const lastQuizAskedAtByRoom = new Map<string, number>();
const lastQuizQuestionIdxByRoom = new Map<string, number>();

function askQuestionFromQuizBot(roomId: string): ActiveContest | null {
  if (!state.rooms.some((r) => r.id === roomId)) return null;
  if (CONTEST_QUESTION_BANK.length === 0) return null;
  const prevIdx = lastQuizQuestionIdxByRoom.get(roomId) ?? -1;
  let nextIdx = Math.floor(Math.random() * CONTEST_QUESTION_BANK.length);
  if (CONTEST_QUESTION_BANK.length > 1 && nextIdx === prevIdx) {
    nextIdx = (nextIdx + 1) % CONTEST_QUESTION_BANK.length;
  }
  lastQuizQuestionIdxByRoom.set(roomId, nextIdx);
  lastQuizAskedAtByRoom.set(roomId, Date.now());

  const chosen = CONTEST_QUESTION_BANK[nextIdx];
  const quizBot = state.users[QUIZ_BOT_ID];
  const botName = quizBot?.name || state.botSettings.quizBotName || 'حكيم المسابقات ❓';
  const prize = Math.min(Math.max(Number(state.botSettings.quizPrizeCoins) || chosen.prizeCoins, 10), 10000);

  const contest: ActiveContest = {
    id: crypto.randomUUID(),
    roomId,
    type: 'trivia',
    question: chosen.question,
    answer: chosen.answer,
    prizeCoins: prize,
    createdBy: botName,
    createdAt: Date.now(),
  };
  state.activeContests[roomId] = contest;

  const publicContest: ActiveContest = {
    id: contest.id,
    roomId: contest.roomId,
    type: contest.type,
    question: contest.question,
    prizeCoins: contest.prizeCoins,
    createdBy: contest.createdBy,
    createdAt: contest.createdAt,
  };

  broadcastRoom(roomId, {
    type: 'contest:updated',
    roomId,
    contest: publicContest,
    contestWinners: state.contestWinners,
  });

  sendBotRoomMessage(
    QUIZ_BOT_ID,
    roomId,
    `❓ سؤال جديد من ${botName} (الجائزة: ${prize} كوينز 🪙 + ⭐ تقييم): ${chosen.question} — اكتب الإجابة في الشات الآن!`
  );
  scheduleSave();
  return publicContest;
}

function awardContestWin(winnerUser: UserProfile, roomId: string, contest: ActiveContest) {
  delete state.activeContests[roomId];
  lastQuizAskedAtByRoom.set(roomId, Date.now());

  winnerUser.coins =
    (typeof winnerUser.coins === 'number' ? winnerUser.coins : INITIAL_USER_COINS) +
    contest.prizeCoins;
  winnerUser.contestWins = (winnerUser.contestWins || 0) + 1;
  winnerUser.stars = (winnerUser.starredBy?.length || 0) + winnerUser.contestWins;

  const entry: ContestWinnerEntry = {
    id: crypto.randomUUID(),
    userId: winnerUser.id,
    userName: winnerUser.name,
    userAvatar: winnerUser.avatarUrl,
    question: contest.question,
    answer: contest.answer || '',
    prizeCoins: contest.prizeCoins,
    starsGained: 1,
    totalWins: winnerUser.contestWins,
    createdAt: Date.now(),
  };
  state.contestWinners = [entry, ...state.contestWinners].slice(0, 60);

  broadcastAll({ type: 'user:updated', user: winnerUser });
  broadcastRoom(roomId, {
    type: 'contest:updated',
    roomId,
    contest: null,
    winner: { name: winnerUser.name, prizeCoins: contest.prizeCoins, starsGained: 1 },
    contestWinners: state.contestWinners,
  });

  const celebration = `🏆 أحسنت يا ${winnerUser.name}! الإجابة صحيحة ("${contest.answer || contest.question}") — ربحت ${contest.prizeCoins} كوينز 🪙 + ارتفع تقييمك (+1 ⭐ ليصبح ${winnerUser.stars}) وسُجّلت في قائمة المسابقات!`;
  if (state.users[QUIZ_BOT_ID] && state.botSettings.quizBotEnabled) {
    sendBotRoomMessage(QUIZ_BOT_ID, roomId, celebration);
  } else {
    const winMsg: ChatMessage = {
      id: crypto.randomUUID(),
      roomId,
      senderId: 'system',
      senderName: '🏆 فائز المسابقة',
      senderAvatar: '',
      senderRankId: 'site_owner',
      senderRankName: 'الجوائز والمسابقات',
      bubbleColor: '#78350f',
      textColor: '#fde047',
      type: 'system',
      text: celebration,
      reactions: {},
      createdAt: Date.now(),
    };
    if (!state.messages[roomId]) state.messages[roomId] = [];
    state.messages[roomId].push(winMsg);
    broadcastRoom(roomId, { type: 'chat:message', message: winMsg });
  }
  scheduleSave();
}

function executeBotKick(
  target: UserProfile,
  roomId: string,
  reason: string,
  announce = true
) {
  if (target.isBot) return;
  const adminBot = state.users[ADMIN_BOT_ID];
  const botName = adminBot?.name || 'حورس الحارس 🛡️';
  const cleanReason = sanitizeText(reason, 200) || 'التلفظ بلفظ خارج';

  target.isOnline = false;
  sendToUser(target.id, {
    type: 'user:kicked',
    reason: `تم طردك فوراً بواسطة ${botName}: ${cleanReason}`,
  });
  for (const client of clients) {
    if (client.userId === target.id) {
      client.userId = null;
    }
  }
  broadcastAll({ type: 'user:updated', user: target });
  addAdminLog('طرد تلقائي (بوت الإدارة)', botName, cleanReason, target.name);
  if (announce && state.botSettings.adminBotEnabled) {
    sendBotRoomMessage(
      ADMIN_BOT_ID,
      roomId,
      `🛡️ تم طرد ${target.name} فوراً من الروم (${cleanReason}). يُرجى الالتزام بآداب الدردشة.`
    );
  }
  scheduleSave();
}

function getBaseBotName(fullName: string): string {
  return fullName
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim()
    .toLowerCase();
}

function isMessageAddressingBot(
  text: string,
  botId: string,
  botName: string,
  replyToSenderName?: string,
  extraAliases: string[] = []
): boolean {
  if (replyToSenderName && replyToSenderName.trim() === botName.trim()) {
    return true;
  }
  const lower = text.toLowerCase();
  const baseName = getBaseBotName(botName);
  const firstWord = baseName.split(/\s+/)[0] || '';
  if (baseName && lower.includes(baseName)) return true;
  if (firstWord && firstWord.length >= 2 && lower.includes(firstWord)) return true;
  if (botId === ADMIN_BOT_ID) {
    return extraAliases.some((alias) => lower.includes(alias));
  }
  return extraAliases.some((alias) => lower.includes(alias));
}

function findUserByNameQuery(query: string): UserProfile | undefined {
  const clean = query.trim().toLowerCase();
  if (!clean) return undefined;
  const nonBots = Object.values(state.users).filter((u) => !u.isBot);
  return (
    nonBots.find((u) => u.name.trim().toLowerCase() === clean) ||
    nonBots.find((u) => u.name.toLowerCase().includes(clean)) ||
    nonBots.find((u) => clean.includes(u.name.trim().toLowerCase()) && u.name.trim().length >= 2)
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  // Serve uploaded media files safely
  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp|gif|mp4|webm|ogg|mp3|wav)$/i.test(filename)) {
      res.status(400).json({ error: 'اسم ملف غير صالح' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'غير مصرح' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'الملف غير موجود' });
      return;
    }
    res.sendFile(resolved);
  });

  // Upload image/video/audio endpoint
  app.post('/api/upload', (req, res) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'بيانات الملف مطلوبة' });
      return;
    }
    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif)|video\/(?:mp4|webm|quicktime)|audio\/(?:webm|ogg|mp4|mpeg|wav));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl
    );
    if (!match) {
      res.status(400).json({ error: 'صيغة الملف غير مدعومة' });
      return;
    }
    const mime = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 15 * 1024 * 1024) {
      res.status(413).json({ error: 'حجم الملف يتجاوز 15 ميجابايت' });
      return;
    }
    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mp4',
      'audio/webm': 'webm',
      'audio/ogg': 'ogg',
      'audio/mp4': 'mp4',
      'audio/mpeg': 'mp3',
      'audio/wav': 'wav',
    };
    const ext = extMap[mime] || 'bin';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'مسار غير صالح' });
      return;
    }
    ensureDirectories();
    fs.writeFileSync(targetPath, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  // Public bootstrap check for existing profile
  app.get('/api/profile/:id', (req, res) => {
    const user = state.users[req.params.id];
    if (!user) {
      res.status(404).json({ error: 'غير موجود' });
      return;
    }
    res.json({ user, ranks: state.ranks, rooms: state.rooms.map(sanitizeRoomForClient) });
  });

  // Public room messages snapshot for non-password rooms so chat text stays visible on boot/reconnect
  app.get('/api/room/:roomId/messages', (req, res) => {
    const room = state.rooms.find((r) => r.id === req.params.roomId) || state.rooms[0];
    if (!room) {
      res.status(404).json({ error: 'الروم غير موجود' });
      return;
    }
    if (room.password && room.password.length > 0) {
      res.json({
        room: sanitizeRoomForClient(room),
        ranks: state.ranks,
        messages: [],
        users: Object.values(state.users),
        botSettings: state.botSettings,
        contestWinners: state.contestWinners,
      });
      return;
    }
    res.json({
      room: sanitizeRoomForClient(room),
      ranks: state.ranks,
      messages: state.messages[room.id] || [],
      users: Object.values(state.users),
      botSettings: state.botSettings,
      contestWinners: state.contestWinners,
    });
  });

  // Unsubscribe / remove user account
  app.post('/api/profile/unsubscribe', (req, res) => {
    const { userId } = req.body as { userId?: string };
    if (!userId || !state.users[userId]) {
      res.json({ ok: true });
      return;
    }
    delete state.users[userId];
    for (const client of clients) {
      if (client.userId === userId) {
        client.userId = null;
      }
    }
    broadcastAll({ type: 'user:removed', userId });
    scheduleSave();
    res.json({ ok: true });
  });

  // Admin Login (verifies passcode 2255 or env override on server)
  app.post('/api/admin/login', (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (typeof passcode !== 'string' || !passcode.trim()) {
      res.status(400).json({ error: 'يرجى إدخال كلمة مرور الإدارة' });
      return;
    }
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
      return;
    }
    const token = crypto.randomBytes(32).toString('hex');
    adminTokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
    res.json({
      token,
      rooms: state.rooms,
      ranks: state.ranks,
      adminLogs: state.adminLogs,
      botSettings: state.botSettings,
    });
  });

  // Admin: Update Bot Settings
  app.post('/api/admin/bots', (req, res) => {
    const { botSettings, actorUserId } = req.body as {
      botSettings?: Partial<BotSettings>;
      actorUserId?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية إدارة البوتات' });
      return;
    }
    if (!botSettings) {
      res.status(400).json({ error: 'إعدادات البوتات مطلوبة' });
      return;
    }
    state.botSettings = {
      socialBotEnabled:
        typeof botSettings.socialBotEnabled === 'boolean'
          ? botSettings.socialBotEnabled
          : state.botSettings.socialBotEnabled,
      socialBotName:
        typeof botSettings.socialBotName === 'string' && botSettings.socialBotName.trim()
          ? sanitizeText(botSettings.socialBotName, 40)
          : state.botSettings.socialBotName,
      adminBotEnabled:
        typeof botSettings.adminBotEnabled === 'boolean'
          ? botSettings.adminBotEnabled
          : state.botSettings.adminBotEnabled,
      adminBotName:
        typeof botSettings.adminBotName === 'string' && botSettings.adminBotName.trim()
          ? sanitizeText(botSettings.adminBotName, 40)
          : state.botSettings.adminBotName,
      autoKickOnProfanity:
        typeof botSettings.autoKickOnProfanity === 'boolean'
          ? botSettings.autoKickOnProfanity
          : state.botSettings.autoKickOnProfanity,
      socialReplyMode:
        botSettings.socialReplyMode === 'always' || botSettings.socialReplyMode === 'smart'
          ? botSettings.socialReplyMode
          : state.botSettings.socialReplyMode,
      quizBotEnabled:
        typeof botSettings.quizBotEnabled === 'boolean'
          ? botSettings.quizBotEnabled
          : state.botSettings.quizBotEnabled,
      quizBotName:
        typeof botSettings.quizBotName === 'string' && botSettings.quizBotName.trim()
          ? sanitizeText(botSettings.quizBotName, 40)
          : state.botSettings.quizBotName,
      quizIntervalSeconds:
        typeof botSettings.quizIntervalSeconds === 'number'
          ? Math.min(Math.max(Math.round(botSettings.quizIntervalSeconds), 20), 600)
          : state.botSettings.quizIntervalSeconds,
      quizPrizeCoins:
        typeof botSettings.quizPrizeCoins === 'number'
          ? Math.min(Math.max(Math.round(botSettings.quizPrizeCoins), 10), 5000)
          : state.botSettings.quizPrizeCoins,
    };
    ensureBotUsers();
    broadcastAll({ type: 'bots:updated', botSettings: state.botSettings });
    broadcastAll({ type: 'user:updated', user: state.users[SOCIAL_BOT_ID] });
    broadcastAll({ type: 'user:updated', user: state.users[ADMIN_BOT_ID] });
    broadcastAll({ type: 'user:updated', user: state.users[QUIZ_BOT_ID] });
    addAdminLog('تحديث إعدادات البوتات', auth.actorName, 'تم تعديل إعدادات بوت الدردشة وبوت الإدارة وبوت الأسئلة');
    scheduleSave();
    res.json({
      ok: true,
      botSettings: state.botSettings,
      users: [state.users[SOCIAL_BOT_ID], state.users[ADMIN_BOT_ID], state.users[QUIZ_BOT_ID]],
    });
  });

  // Admin: Ask immediate question from Question Bot
  app.post('/api/admin/quiz-bot/ask', (req, res) => {
    const { roomId, actorUserId } = req.body as { roomId?: string; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canPinMessages');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تشغيل سؤال البوت' });
      return;
    }
    const targetRoomId = state.rooms.some((r) => r.id === roomId) ? roomId! : 'main-room';
    const contest = askQuestionFromQuizBot(targetRoomId);
    if (!contest) {
      res.status(400).json({ error: 'تعذر طرح سؤال حالياً' });
      return;
    }
    addAdminLog('سؤال فوري (بوت الأسئلة)', auth.actorName, contest.question, `الجائزة: ${contest.prizeCoins} كوينز`);
    res.json({ ok: true, contest });
  });

  // Admin: Download complete runnable chat project package (.zip)
  app.post('/api/admin/download-project', (req, res) => {
    const { actorUserId } = req.body as { actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تنزيل ملفات الشات' });
      return;
    }
    try {
      const zipBuf = buildChatProjectZip(process.cwd());
      addAdminLog('تنزيل ملف الشات الكامل', auth.actorName, 'تم تصدير حزمة المشروع الكاملة (.zip)');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="pharaoh-queens-chat-full.zip"');
      res.setHeader('Content-Length', String(zipBuf.length));
      res.send(zipBuf);
    } catch (err) {
      console.error('Failed to build project zip:', err);
      res.status(500).json({ error: 'تعذر تجهيز ملف الشات للتنزيل' });
    }
  });

  // Admin: Download full chat data backup (.json)
  app.post('/api/admin/download-backup', (req, res) => {
    const { actorUserId } = req.body as { actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تنزيل النسخة الاحتياطية' });
      return;
    }
    const backup = {
      exportedAt: new Date().toISOString(),
      rooms: state.rooms.map(sanitizeRoomForClient),
      ranks: state.ranks,
      botSettings: state.botSettings,
      users: state.users,
      messages: state.messages,
      privateMessages: state.privateMessages,
      adminLogs: state.adminLogs,
    };
    const jsonBuf = Buffer.from(JSON.stringify(backup, null, 2), 'utf-8');
    addAdminLog('تنزيل نسخة احتياطية', auth.actorName, 'تم تصدير بيانات الغرف والرسائل والأعضاء');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="pharaoh-queens-chat-backup.json"');
    res.setHeader('Content-Length', String(jsonBuf.length));
    res.send(jsonBuf);
  });

  // Admin: Change passcode
  app.post('/api/admin/change-passcode', (req, res) => {
    if (!isValidAdminToken(req.headers.authorization)) {
      res.status(403).json({ error: 'غير مصرح' });
      return;
    }
    const { newPasscode } = req.body as { newPasscode?: string };
    const clean = typeof newPasscode === 'string' ? newPasscode.replace(/\s+/g, '') : '';
    if (clean.length < 4 || clean.length > 32) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 4 أحرف على الأقل' });
      return;
    }
    state.adminPasscodeHash = hashPasscode(clean);
    addAdminLog('تغيير كلمة المرور', 'الإدارة', 'تم تحديث كلمة مرور لوحة الإدارة');
    scheduleSave();
    res.json({ ok: true });
  });

  // Admin: Kick user
  app.post('/api/admin/kick', (req, res) => {
    const { targetUserId, actorUserId, reason } = req.body as {
      targetUserId?: string;
      actorUserId?: string;
      reason?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canKick');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية الطرد' });
      return;
    }
    if (!targetUserId || !state.users[targetUserId]) {
      res.status(404).json({ error: 'المستخدم غير موجود' });
      return;
    }
    const target = state.users[targetUserId];
    if (target.isBot) {
      res.status(400).json({ error: 'لا يمكن طرد البوت من هنا، استخدم تبويب البوتات لإيقافه' });
      return;
    }
    target.isOnline = false;
    sendToUser(targetUserId, {
      type: 'user:kicked',
      reason: sanitizeText(reason, 200) || 'تم طردك من غرفة الدردشة بواسطة الإدارة',
    });
    for (const client of clients) {
      if (client.userId === targetUserId) {
        client.userId = null;
      }
    }
    broadcastAll({ type: 'user:updated', user: target });
    addAdminLog('طرد عضو', auth.actorName, reason || 'طرد من الروم', target.name);
    scheduleSave();
    res.json({ ok: true });
  });

  // Admin: Mute / Unmute user
  app.post('/api/admin/mute', (req, res) => {
    const { targetUserId, actorUserId, isMuted, reason } = req.body as {
      targetUserId?: string;
      actorUserId?: string;
      isMuted?: boolean;
      reason?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canMute');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية الكتم' });
      return;
    }
    if (!targetUserId || !state.users[targetUserId]) {
      res.status(404).json({ error: 'المستخدم غير موجود' });
      return;
    }
    const target = state.users[targetUserId];
    if (target.isBot) {
      res.status(400).json({ error: 'لا يمكن كتم البوت من هنا، استخدم تبويب البوتات' });
      return;
    }
    target.isMuted = Boolean(isMuted);
    target.muteReason = target.isMuted ? sanitizeText(reason, 200) : '';
    broadcastAll({ type: 'user:updated', user: target });
    addAdminLog(
      target.isMuted ? 'كتم عضو' : 'إلغاء كتم',
      auth.actorName,
      target.isMuted ? reason || 'تم كتم العضو' : 'تم فك الكتم عن العضو',
      target.name
    );
    scheduleSave();
    res.json({ ok: true, user: target });
  });

  // Admin: Ban / Unban user
  app.post('/api/admin/ban', (req, res) => {
    const { targetUserId, actorUserId, isBanned, reason } = req.body as {
      targetUserId?: string;
      actorUserId?: string;
      isBanned?: boolean;
      reason?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canBan');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية الحظر' });
      return;
    }
    if (!targetUserId || !state.users[targetUserId]) {
      res.status(404).json({ error: 'المستخدم غير موجود' });
      return;
    }
    const target = state.users[targetUserId];
    if (target.isBot) {
      res.status(400).json({ error: 'لا يمكن حظر البوت من هنا، استخدم تبويب البوتات' });
      return;
    }
    target.isBanned = Boolean(isBanned);
    target.banReason = target.isBanned ? sanitizeText(reason, 200) || 'تم حظرك من الدردشة' : '';
    if (target.isBanned) {
      target.isOnline = false;
      sendToUser(targetUserId, { type: 'user:banned', reason: target.banReason });
      for (const client of clients) {
        if (client.userId === targetUserId) {
          client.userId = null;
        }
      }
    }
    broadcastAll({ type: 'user:updated', user: target });
    addAdminLog(
      target.isBanned ? 'حظر عضو' : 'فك حظر',
      auth.actorName,
      target.isBanned ? target.banReason : 'تم رفع الحظر',
      target.name
    );
    scheduleSave();
    res.json({ ok: true, user: target });
  });

  // Admin: Assign Rank
  app.post('/api/admin/set-rank', (req, res) => {
    const { targetUserId, actorUserId, rankId, customBubbleColor } = req.body as {
      targetUserId?: string;
      actorUserId?: string;
      rankId?: RankId;
      customBubbleColor?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRanks');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل الرتب' });
      return;
    }
    if (!targetUserId || !state.users[targetUserId]) {
      res.status(404).json({ error: 'المستخدم غير موجود' });
      return;
    }
    const target = state.users[targetUserId];
    if (rankId) {
      const rank = state.ranks.find((r) => r.id === rankId);
      if (!rank) {
        res.status(400).json({ error: 'الرتبة غير صالحة' });
        return;
      }
      if (!rank.enabled) {
        res.status(400).json({ error: 'هذه الرتبة غير مفعلة حالياً' });
        return;
      }
      target.rankId = rank.id;
      addAdminLog('ترقية / تعيين رتبة', auth.actorName, `الرتبة الجديدة: ${rank.name}`, target.name);
    }
    if (typeof customBubbleColor === 'string') {
      target.customBubbleColor = /^#[0-9a-fA-F]{6}$/.test(customBubbleColor) ? customBubbleColor : '';
    }
    broadcastAll({ type: 'user:updated', user: target });
    scheduleSave();
    res.json({ ok: true, user: target });
  });

  // Admin: Update Rank Config (toggle enabled, colors, permissions)
  app.post('/api/admin/update-rank', (req, res) => {
    const { rank, actorUserId } = req.body as { rank?: RankConfig; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRanks');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل إعدادات الرتب' });
      return;
    }
    if (!rank || !rank.id) {
      res.status(400).json({ error: 'بيانات الرتبة غير مكتملة' });
      return;
    }
    const idx = state.ranks.findIndex((r) => r.id === rank.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الرتبة غير موجودة' });
      return;
    }
    state.ranks[idx] = {
      ...state.ranks[idx],
      enabled: rank.id === 'member' ? true : Boolean(rank.enabled),
      bubbleColor: /^#[0-9a-fA-F]{6}$/.test(rank.bubbleColor)
        ? rank.bubbleColor
        : state.ranks[idx].bubbleColor,
      textColor: /^#[0-9a-fA-F]{6}$/.test(rank.textColor)
        ? rank.textColor
        : state.ranks[idx].textColor,
      badgeColor: /^#[0-9a-fA-F]{6}$/.test(rank.badgeColor)
        ? rank.badgeColor
        : state.ranks[idx].badgeColor,
      permissions: { ...state.ranks[idx].permissions, ...rank.permissions },
    };
    broadcastAll({ type: 'ranks:updated', ranks: state.ranks });
    addAdminLog('تحديث إعدادات رتبة', auth.actorName, `رتبة ${state.ranks[idx].name}`);
    scheduleSave();
    res.json({ ok: true, ranks: state.ranks });
  });

  // Admin: Update Room Settings
  app.post('/api/admin/update-room', (req, res) => {
    const { room, actorUserId } = req.body as { room?: Partial<ChatRoom>; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل الروم' });
      return;
    }
    if (!room || !room.id) {
      res.status(400).json({ error: 'معرف الروم مطلوب' });
      return;
    }
    const idx = state.rooms.findIndex((r) => r.id === room.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الروم غير موجود' });
      return;
    }
    const existing = state.rooms[idx];
    const updated: ChatRoom = {
      ...existing,
      name: sanitizeText(room.name, 60) || existing.name,
      topic: sanitizeText(room.topic, 180),
      pinnedMessage: sanitizeText(room.pinnedMessage, 300),
      isLocked: typeof room.isLocked === 'boolean' ? room.isLocked : existing.isLocked,
      password: typeof room.password === 'string' ? room.password.trim().slice(0, 32) : existing.password,
      slowModeSeconds:
        typeof room.slowModeSeconds === 'number'
          ? Math.max(0, Math.min(120, room.slowModeSeconds))
          : existing.slowModeSeconds,
      maxUsers:
        typeof room.maxUsers === 'number'
          ? Math.max(2, Math.min(1000, room.maxUsers))
          : existing.maxUsers,
      allowPhotos: typeof room.allowPhotos === 'boolean' ? room.allowPhotos : existing.allowPhotos,
      allowVideos: typeof room.allowVideos === 'boolean' ? room.allowVideos : existing.allowVideos,
      allowEmojis: typeof room.allowEmojis === 'boolean' ? room.allowEmojis : existing.allowEmojis,
      allowVoice: typeof room.allowVoice === 'boolean' ? room.allowVoice : existing.allowVoice,
      allowPrivateChat:
        typeof room.allowPrivateChat === 'boolean' ? room.allowPrivateChat : existing.allowPrivateChat,
      blockLinks: typeof room.blockLinks === 'boolean' ? room.blockLinks : existing.blockLinks,
      bannedWords: Array.isArray(room.bannedWords)
        ? room.bannedWords.map((w) => String(w).trim()).filter(Boolean).slice(0, 100)
        : existing.bannedWords,
      backgroundColor:
        typeof room.backgroundColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(room.backgroundColor)
          ? room.backgroundColor
          : existing.backgroundColor,
      accentColor:
        typeof room.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(room.accentColor)
          ? room.accentColor
          : existing.accentColor,
      fontSize:
        room.fontSize === 'sm' || room.fontSize === 'base' || room.fontSize === 'lg'
          ? room.fontSize
          : existing.fontSize,
    };
    state.rooms[idx] = updated;
    broadcastAll({ type: 'room:updated', room: sanitizeRoomForClient(updated) });
    addAdminLog('تحديث إعدادات الروم', auth.actorName, `تم تحديث ${updated.name}`);
    scheduleSave();
    res.json({ ok: true, room: sanitizeRoomForClient(updated) });
  });

  // Admin: Create new Room
  app.post('/api/admin/create-room', (req, res) => {
    const { name, topic, actorUserId } = req.body as {
      name?: string;
      topic?: string;
      actorUserId?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية إنشاء غرف' });
      return;
    }
    const cleanName = sanitizeText(name, 60);
    if (!cleanName) {
      res.status(400).json({ error: 'اسم الروم مطلوب' });
      return;
    }
    const newRoom: ChatRoom = {
      id: `room-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      topic: sanitizeText(topic, 180) || 'غرفة دردشة جديدة',
      pinnedMessage: '',
      isLocked: false,
      password: '',
      slowModeSeconds: 0,
      maxUsers: 100,
      allowPhotos: true,
      allowVideos: true,
      allowEmojis: true,
      allowVoice: true,
      allowPrivateChat: true,
      blockLinks: false,
      bannedWords: [],
      backgroundColor: '#000000',
      accentColor: '#ffffff',
      fontSize: 'base',
    };
    state.rooms.push(newRoom);
    state.messages[newRoom.id] = [];
    broadcastAll({ type: 'rooms:updated', rooms: state.rooms.map(sanitizeRoomForClient) });
    addAdminLog('إنشاء روم جديد', auth.actorName, cleanName);
    scheduleSave();
    res.json({ ok: true, room: sanitizeRoomForClient(newRoom) });
  });

  // Admin: Delete Room
  app.post('/api/admin/delete-room', (req, res) => {
    const { roomId, actorUserId } = req.body as { roomId?: string; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRooms');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية حذف الغرف' });
      return;
    }
    if (!roomId || roomId === 'main-room') {
      res.status(400).json({ error: 'لا يمكن حذف الروم الرئيسي' });
      return;
    }
    const room = state.rooms.find((r) => r.id === roomId);
    state.rooms = state.rooms.filter((r) => r.id !== roomId);
    delete state.messages[roomId];
    for (const client of clients) {
      if (client.roomId === roomId) {
        client.roomId = 'main-room';
        sendToWs(client.ws, {
          type: 'room:switched',
          roomId: 'main-room',
          messages: state.messages['main-room'] || [],
        });
      }
    }
    broadcastAll({ type: 'rooms:updated', rooms: state.rooms.map(sanitizeRoomForClient) });
    addAdminLog('حذف روم', auth.actorName, room?.name || roomId);
    scheduleSave();
    res.json({ ok: true });
  });

  // Admin: Clear Room Messages
  app.post('/api/admin/clear-room', (req, res) => {
    const { roomId, actorUserId } = req.body as { roomId?: string; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canDeleteMessages');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية مسح الدردشة' });
      return;
    }
    const targetRoomId = roomId || 'main-room';
    state.messages[targetRoomId] = [];
    broadcastRoom(targetRoomId, { type: 'chat:cleared', roomId: targetRoomId });
    addAdminLog('مسح رسائل الروم', auth.actorName, `تم مسح الدردشة في ${targetRoomId}`);
    scheduleSave();
    res.json({ ok: true });
  });

  // Admin: Grant or Deduct Coins
  app.post('/api/admin/coins', (req, res) => {
    const { targetUserId, actorUserId, delta } = req.body as {
      targetUserId?: string;
      actorUserId?: string;
      delta?: number;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canManageRanks');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل الكوينزات' });
      return;
    }
    const target = targetUserId ? state.users[targetUserId] : undefined;
    if (!target) {
      res.status(404).json({ error: 'العضو غير موجود' });
      return;
    }
    const amount = Math.round(Number(delta) || 0);
    if (amount === 0 || Math.abs(amount) > 100000) {
      res.status(400).json({ error: 'قيمة الكوينز غير صالحة' });
      return;
    }
    const currentCoins = typeof target.coins === 'number' ? target.coins : INITIAL_USER_COINS;
    target.coins = Math.max(0, currentCoins + amount);
    broadcastAll({ type: 'user:updated', user: target });
    addAdminLog(
      amount > 0 ? 'منح كوينز' : 'خصم كوينز',
      auth.actorName,
      target.name,
      `${amount > 0 ? `+${amount}` : amount} كوينز (الرصيد: ${target.coins})`
    );
    scheduleSave();
    res.json({ ok: true, user: target });
  });

  // Admin: Start Live Room Contest
  app.post('/api/admin/contest/start', (req, res) => {
    const { roomId, question, answer, prizeCoins, actorUserId } = req.body as {
      roomId?: string;
      question?: string;
      answer?: string;
      prizeCoins?: number;
      actorUserId?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canPinMessages');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية إطلاق المسابقات' });
      return;
    }
    const targetRoomId = state.rooms.some((r) => r.id === roomId) ? roomId! : 'main-room';
    const cleanQ = sanitizeText(question, 220);
    const cleanA = sanitizeText(answer, 100);
    const prize = Math.min(Math.max(Math.round(Number(prizeCoins) || 100), 10), 10000);
    if (!cleanQ || !cleanA) {
      res.status(400).json({ error: 'يرجى كتابة السؤال والإجابة الصحيحة' });
      return;
    }
    const contest: ActiveContest = {
      id: crypto.randomUUID(),
      roomId: targetRoomId,
      type: 'trivia',
      question: cleanQ,
      answer: cleanA,
      prizeCoins: prize,
      createdBy: auth.actorName,
      createdAt: Date.now(),
    };
    state.activeContests[targetRoomId] = contest;
    const publicContest: ActiveContest = {
      id: contest.id,
      roomId: contest.roomId,
      type: contest.type,
      question: contest.question,
      prizeCoins: contest.prizeCoins,
      createdBy: contest.createdBy,
      createdAt: contest.createdAt,
    };
    broadcastRoom(targetRoomId, {
      type: 'contest:updated',
      roomId: targetRoomId,
      contest: publicContest,
    });
    const sysMsg: ChatMessage = {
      id: crypto.randomUUID(),
      roomId: targetRoomId,
      senderId: 'system',
      senderName: '🏆 مسابقة الروم',
      senderAvatar: '',
      senderRankId: 'site_owner',
      senderRankName: 'الجوائز والمسابقات',
      bubbleColor: '#78350f',
      textColor: '#fde047',
      type: 'system',
      text: `🏆 مسابقة جديدة من ${auth.actorName} (الجائزة: ${prize} كوينز 🪙): "${cleanQ}" — اكتب الإجابة في الشات الآن!`,
      reactions: {},
      createdAt: Date.now(),
    };
    if (!state.messages[targetRoomId]) state.messages[targetRoomId] = [];
    state.messages[targetRoomId].push(sysMsg);
    broadcastRoom(targetRoomId, { type: 'chat:message', message: sysMsg });
    addAdminLog('إطلاق مسابقة', auth.actorName, cleanQ, `الجائزة: ${prize} كوينز`);
    scheduleSave();
    res.json({ ok: true, contest: publicContest });
  });

  // Admin: Instant Random Raffle Winner
  app.post('/api/admin/contest/raffle', (req, res) => {
    const { roomId, prizeCoins, actorUserId } = req.body as {
      roomId?: string;
      prizeCoins?: number;
      actorUserId?: string;
    };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canPinMessages');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية إجراء السحب' });
      return;
    }
    const targetRoomId = state.rooms.some((r) => r.id === roomId) ? roomId! : 'main-room';
    const prize = Math.min(Math.max(Math.round(Number(prizeCoins) || 150), 10), 10000);
    const roomOnlineIds = new Set(
      Array.from(clients)
        .filter((c) => c.roomId === targetRoomId && c.userId)
        .map((c) => c.userId!)
    );
    let candidates = Object.values(state.users).filter(
      (u) => !u.isBot && !u.isBanned && roomOnlineIds.has(u.id)
    );
    if (candidates.length === 0) {
      candidates = Object.values(state.users).filter((u) => !u.isBot && !u.isBanned && u.isOnline);
    }
    if (candidates.length === 0) {
      res.status(400).json({ error: 'لا يوجد أعضاء متصلون حالياً لإجراء السحب' });
      return;
    }
    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    winner.coins = (typeof winner.coins === 'number' ? winner.coins : INITIAL_USER_COINS) + prize;
    broadcastAll({ type: 'user:updated', user: winner });
    const sysMsg: ChatMessage = {
      id: crypto.randomUUID(),
      roomId: targetRoomId,
      senderId: 'system',
      senderName: '🎁 سحب الحظ الملكي',
      senderAvatar: '',
      senderRankId: 'site_owner',
      senderRankName: 'الجوائز والحظ',
      bubbleColor: '#78350f',
      textColor: '#fde047',
      type: 'system',
      text: `🎁 ألف مبروك لـ ${winner.name}! فاز في السحب العشوائي بـ ${prize} كوينز 🪙`,
      reactions: {},
      createdAt: Date.now(),
    };
    if (!state.messages[targetRoomId]) state.messages[targetRoomId] = [];
    state.messages[targetRoomId].push(sysMsg);
    broadcastRoom(targetRoomId, { type: 'chat:message', message: sysMsg });
    broadcastRoom(targetRoomId, {
      type: 'contest:updated',
      roomId: targetRoomId,
      contest: state.activeContests[targetRoomId]
        ? {
            id: state.activeContests[targetRoomId].id,
            roomId: state.activeContests[targetRoomId].roomId,
            type: state.activeContests[targetRoomId].type,
            question: state.activeContests[targetRoomId].question,
            prizeCoins: state.activeContests[targetRoomId].prizeCoins,
            createdBy: state.activeContests[targetRoomId].createdBy,
            createdAt: state.activeContests[targetRoomId].createdAt,
          }
        : null,
      winner: { name: winner.name, prizeCoins: prize },
    });
    addAdminLog('سحب عشوائي', auth.actorName, winner.name, `فاز بـ ${prize} كوينز`);
    scheduleSave();
    res.json({ ok: true, winnerName: winner.name, prizeCoins: prize });
  });

  // Admin: Stop Active Contest
  app.post('/api/admin/contest/stop', (req, res) => {
    const { roomId, actorUserId } = req.body as { roomId?: string; actorUserId?: string };
    const auth = checkActorPermission(req.headers.authorization, actorUserId, 'canPinMessages');
    if (!auth.allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية إنهاء المسابقة' });
      return;
    }
    const targetRoomId = roomId || 'main-room';
    delete state.activeContests[targetRoomId];
    broadcastRoom(targetRoomId, { type: 'contest:updated', roomId: targetRoomId, contest: null });
    addAdminLog('إنهاء المسابقة', auth.actorName, targetRoomId);
    scheduleSave();
    res.json({ ok: true });
  });

  const server = http.createServer(app);

  // Vite or Static Frontend
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true' ? { server } : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      userId: null,
      roomId: 'main-room',
    };
    clients.add(session);

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const eventType = msg.type;

      if (eventType === 'auth:join') {
        const profileInput = msg.profile as Partial<UserProfile> | undefined;
        const requestedRoomId = typeof msg.roomId === 'string' ? msg.roomId : 'main-room';
        if (!profileInput || !profileInput.id) {
          sendToWs(ws, { type: 'error', message: 'بيانات الملف الشخصي غير مكتملة' });
          return;
        }

        const existing = state.users[profileInput.id];
        if (existing?.isBanned) {
          sendToWs(ws, {
            type: 'user:banned',
            reason: existing.banReason || 'أنت محظور من دخول الدردشة',
          });
          return;
        }

        const now = Date.now();
        const user: UserProfile = {
          id: profileInput.id,
          name: sanitizeText(profileInput.name, 40) || existing?.name || 'عضو جديد',
          status: sanitizeText(profileInput.status, 100) || existing?.status || '',
          avatarUrl:
            typeof profileInput.avatarUrl === 'string' && isValidMediaUrl(profileInput.avatarUrl)
              ? profileInput.avatarUrl
              : existing?.avatarUrl || '',
          birthDate: sanitizeText(profileInput.birthDate, 30) || existing?.birthDate || '',
          gender: sanitizeText(profileInput.gender, 20) || existing?.gender || '',
          commentSetting:
            profileInput.commentSetting === 'members' || profileInput.commentSetting === 'none'
              ? profileInput.commentSetting
              : 'all',
          privateChatSetting: profileInput.privateChatSetting === 'deny' ? 'deny' : 'allow',
          notificationSetting:
            profileInput.notificationSetting === 'sound_and_icon' ||
            profileInput.notificationSetting === 'none'
              ? profileInput.notificationSetting
              : 'icon_only',
          rankId: existing?.rankId || 'member',
          customBubbleColor:
            typeof profileInput.customBubbleColor === 'string' &&
            /^#[0-9a-fA-F]{6}$/.test(profileInput.customBubbleColor)
              ? profileInput.customBubbleColor
              : existing?.customBubbleColor || '',
          nameThemeId:
            typeof profileInput.nameThemeId === 'string' &&
            profileInput.nameThemeId.trim() &&
            isItemUnlocked(
              { unlockedItems: existing?.unlockedItems || [] },
              `theme:${sanitizeText(profileInput.nameThemeId, 32)}`
            )
              ? sanitizeText(profileInput.nameThemeId, 32)
              : existing?.nameThemeId || 'classic',
          nameFontId:
            typeof profileInput.nameFontId === 'string' &&
            profileInput.nameFontId.trim() &&
            isItemUnlocked(
              { unlockedItems: existing?.unlockedItems || [] },
              `font:${sanitizeText(profileInput.nameFontId, 32)}`
            )
              ? sanitizeText(profileInput.nameFontId, 32)
              : existing?.nameFontId || 'cairo',
          nameFrameId:
            typeof profileInput.nameFrameId === 'string' &&
            profileInput.nameFrameId.trim() &&
            isItemUnlocked(
              { unlockedItems: existing?.unlockedItems || [] },
              `frame:${sanitizeText(profileInput.nameFrameId, 32)}`
            )
              ? sanitizeText(profileInput.nameFrameId, 32)
              : existing?.nameFrameId || 'none',
          customTextColor:
            typeof profileInput.customTextColor === 'string' &&
            (/^#[0-9a-fA-F]{6}$/.test(profileInput.customTextColor) ||
              /^grad:[a-z0-9_]{1,20}$/.test(profileInput.customTextColor)) &&
            isItemUnlocked(
              { unlockedItems: existing?.unlockedItems || [] },
              `text:${profileInput.customTextColor}`
            )
              ? profileInput.customTextColor
              : existing?.customTextColor || '',
          coins: typeof existing?.coins === 'number' ? existing.coins : INITIAL_USER_COINS,
          unlockedItems: Array.isArray(existing?.unlockedItems) ? existing.unlockedItems : [],
          lastLuckSpinAt: existing?.lastLuckSpinAt || 0,
          contestWins: existing?.contestWins || 0,
          stars: existing?.stars || 0,
          starredBy: existing?.starredBy || [],
          photos: existing?.photos || [],
          videos: existing?.videos || [],
          comments: existing?.comments || [],
          isOnline: true,
          isMuted: existing?.isMuted || false,
          muteReason: existing?.muteReason || '',
          isBanned: false,
          createdAt: existing?.createdAt || now,
          lastSeen: now,
        };

        state.users[user.id] = user;
        session.userId = user.id;
        session.roomId = state.rooms.some((r) => r.id === requestedRoomId)
          ? requestedRoomId
          : 'main-room';

        ensureBotUsers();
        const myPrivate = state.privateMessages.filter(
          (pm) => pm.fromId === user.id || pm.toId === user.id
        );
        const roomContest = state.activeContests[session.roomId];
        const publicContest = roomContest
          ? {
              id: roomContest.id,
              roomId: roomContest.roomId,
              type: roomContest.type,
              question: roomContest.question,
              prizeCoins: roomContest.prizeCoins,
              createdBy: roomContest.createdBy,
              createdAt: roomContest.createdAt,
            }
          : null;

        sendToWs(ws, {
          type: 'init:state',
          user,
          roomId: session.roomId,
          rooms: state.rooms.map(sanitizeRoomForClient),
          ranks: state.ranks,
          users: Object.values(state.users),
          messages: state.messages[session.roomId] || [],
          privateMessages: myPrivate,
          botSettings: state.botSettings,
          activeContest: publicContest,
          contestWinners: state.contestWinners,
        });

        broadcastAll({ type: 'user:updated', user });
        scheduleSave();

        // Friendly human-like welcome from Social Bot (throttled per user & persisted message history)
        if (state.botSettings.socialBotEnabled && !user.isBot) {
          const lastWelcome = lastBotWelcomeByUser.get(user.id) || 0;
          const joinedRoomId = session.roomId;
          const recentlyWelcomedInRoom = (state.messages[joinedRoomId] || []).some(
            (m) =>
              m.senderId === SOCIAL_BOT_ID &&
              now - m.createdAt < 10 * 60 * 1000 &&
              m.text.includes(user.name)
          );
          if (now - lastWelcome > 10 * 60 * 1000 && !recentlyWelcomedInRoom) {
            lastBotWelcomeByUser.set(user.id, now);
            const joinedRoom = state.rooms.find((r) => r.id === joinedRoomId) || state.rooms[0];
            void (async () => {
              try {
                const welcomeText = await generateHumanBotReply({
                  botName: state.users[SOCIAL_BOT_ID]?.name || state.botSettings.socialBotName,
                  roomName: joinedRoom?.name || 'الروم الرئيسي',
                  senderName: user.name,
                  userMessage: '',
                  recentMessages: [],
                  isWelcome: true,
                });
                if (welcomeText && state.users[user.id]?.isOnline) {
                  sendBotRoomMessage(SOCIAL_BOT_ID, joinedRoomId, welcomeText);
                }
              } catch (err) {
                const msgText = err instanceof Error ? err.message : String(err);
                if (msgText.includes('GEMINI_API_KEY') || msgText.includes('403')) {
                  notifyGeminiError(user.id, err);
                } else {
                  console.error('[Bot Welcome Transient Error]:', msgText);
                }
              }
            })();
          }
        }
        return;
      }

      if (!session.userId || !state.users[session.userId]) {
        return;
      }
      const currentUser = state.users[session.userId];
      if (currentUser.isBanned) {
        sendToWs(ws, { type: 'user:banned', reason: currentUser.banReason || 'تم حظرك' });
        return;
      }

      if (eventType === 'profile:update') {
        const patch = msg.profile as Partial<UserProfile> | undefined;
        if (!patch) return;
        if (typeof patch.name === 'string' && patch.name.trim()) {
          currentUser.name = sanitizeText(patch.name, 40);
        }
        if (typeof patch.status === 'string') currentUser.status = sanitizeText(patch.status, 100);
        if (typeof patch.avatarUrl === 'string' && (patch.avatarUrl === '' || isValidMediaUrl(patch.avatarUrl))) {
          currentUser.avatarUrl = patch.avatarUrl;
        }
        if (typeof patch.birthDate === 'string') currentUser.birthDate = sanitizeText(patch.birthDate, 30);
        if (typeof patch.gender === 'string') currentUser.gender = sanitizeText(patch.gender, 20);
        if (patch.commentSetting === 'all' || patch.commentSetting === 'members' || patch.commentSetting === 'none') {
          currentUser.commentSetting = patch.commentSetting;
        }
        if (patch.privateChatSetting === 'allow' || patch.privateChatSetting === 'deny') {
          currentUser.privateChatSetting = patch.privateChatSetting;
        }
        if (
          patch.notificationSetting === 'icon_only' ||
          patch.notificationSetting === 'sound_and_icon' ||
          patch.notificationSetting === 'none'
        ) {
          currentUser.notificationSetting = patch.notificationSetting;
        }
        if (typeof patch.customBubbleColor === 'string') {
          const nextBubble = /^#[0-9a-fA-F]{6}$/.test(patch.customBubbleColor)
            ? patch.customBubbleColor
            : '';
          if (isItemUnlocked(currentUser, `bubble:${nextBubble}`)) {
            currentUser.customBubbleColor = nextBubble;
          }
        }
        if (typeof patch.nameThemeId === 'string') {
          const nextTheme = sanitizeText(patch.nameThemeId, 32) || 'classic';
          if (isItemUnlocked(currentUser, `theme:${nextTheme}`)) {
            currentUser.nameThemeId = nextTheme;
          }
        }
        if (typeof patch.nameFontId === 'string') {
          const nextFont = sanitizeText(patch.nameFontId, 32) || 'cairo';
          if (isItemUnlocked(currentUser, `font:${nextFont}`)) {
            currentUser.nameFontId = nextFont;
          }
        }
        if (typeof patch.nameFrameId === 'string') {
          const nextFrame = sanitizeText(patch.nameFrameId, 32) || 'none';
          if (isItemUnlocked(currentUser, `frame:${nextFrame}`)) {
            currentUser.nameFrameId = nextFrame;
          }
        }
        if (typeof patch.customTextColor === 'string') {
          const nextText =
            /^#[0-9a-fA-F]{6}$/.test(patch.customTextColor) ||
            /^grad:[a-z0-9_]{1,20}$/.test(patch.customTextColor)
              ? patch.customTextColor
              : '';
          if (isItemUnlocked(currentUser, `text:${nextText}`)) {
            currentUser.customTextColor = nextText;
          }
        }
        currentUser.lastSeen = Date.now();
        broadcastAll({ type: 'user:updated', user: currentUser });
        scheduleSave();
        return;
      }

      if (eventType === 'profile:add_media') {
        const mediaType = msg.mediaType === 'video' ? 'video' : 'photo';
        const url = typeof msg.url === 'string' ? msg.url : '';
        if (!isValidMediaUrl(url)) return;
        const item = {
          id: crypto.randomUUID(),
          url,
          caption: sanitizeText(msg.caption, 120),
          createdAt: Date.now(),
        };
        if (mediaType === 'video') {
          currentUser.videos.unshift(item);
        } else {
          currentUser.photos.unshift(item);
        }
        broadcastAll({ type: 'user:updated', user: currentUser });
        scheduleSave();
        return;
      }

      if (eventType === 'profile:delete_media') {
        const mediaType = msg.mediaType === 'video' ? 'video' : 'photo';
        const mediaId = typeof msg.mediaId === 'string' ? msg.mediaId : '';
        if (mediaType === 'video') {
          currentUser.videos = currentUser.videos.filter((v) => v.id !== mediaId);
        } else {
          currentUser.photos = currentUser.photos.filter((p) => p.id !== mediaId);
        }
        broadcastAll({ type: 'user:updated', user: currentUser });
        scheduleSave();
        return;
      }

      if (eventType === 'profile:star') {
        const targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        const target = state.users[targetId];
        if (!target) return;
        const already = target.starredBy.includes(currentUser.id);
        if (already) {
          target.starredBy = target.starredBy.filter((id) => id !== currentUser.id);
        } else {
          target.starredBy.push(currentUser.id);
          if (target.id !== currentUser.id) {
            target.coins = (typeof target.coins === 'number' ? target.coins : INITIAL_USER_COINS) + 10;
          }
        }
        target.stars = target.starredBy.length + (target.contestWins || 0);
        broadcastAll({ type: 'user:updated', user: target });
        scheduleSave();
        return;
      }

      if (eventType === 'profile:comment') {
        const targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        const text = sanitizeText(msg.text, 300);
        const target = state.users[targetId];
        if (!target || !text) return;
        if (target.commentSetting === 'none' && target.id !== currentUser.id) {
          sendToWs(ws, { type: 'error', message: 'صاحب الملف أغلق التعليقات' });
          return;
        }
        if (target.commentSetting === 'members' && currentUser.rankId === 'member' && target.id !== currentUser.id) {
          sendToWs(ws, { type: 'error', message: 'التعليقات مقتصرة على الأعضاء ذوي الرتب' });
          return;
        }

        if (state.botSettings.adminBotEnabled && state.botSettings.autoKickOnProfanity && !currentUser.isBot) {
          const instantReason = checkInstantProfanity(text, []);
          if (instantReason) {
            executeBotKick(currentUser, session.roomId, instantReason, true);
            return;
          }
        }

        const commentId = crypto.randomUUID();
        target.comments.unshift({
          id: commentId,
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorAvatar: currentUser.avatarUrl,
          text,
          createdAt: Date.now(),
        });
        if (target.comments.length > 100) target.comments = target.comments.slice(0, 100);
        broadcastAll({ type: 'user:updated', user: target });
        scheduleSave();

        if (state.botSettings.adminBotEnabled && state.botSettings.autoKickOnProfanity && !currentUser.isBot) {
          void (async () => {
            try {
              const judgment = await moderateMessageWithGemini(text);
              if (judgment.isOffensive) {
                target.comments = target.comments.filter((c) => c.id !== commentId);
                broadcastAll({ type: 'user:updated', user: target });
                executeBotKick(currentUser, session.roomId, judgment.reason, true);
              }
            } catch (err) {
              notifyGeminiError(currentUser.id, err);
            }
          })();
        }
        return;
      }

      if (eventType === 'profile:delete_comment') {
        const targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        const commentId = typeof msg.commentId === 'string' ? msg.commentId : '';
        const target = state.users[targetId];
        if (!target) return;
        const comment = target.comments.find((c) => c.id === commentId);
        if (!comment) return;
        const actorRank = getRank(currentUser.rankId);
        if (
          target.id === currentUser.id ||
          comment.authorId === currentUser.id ||
          actorRank.permissions.canDeleteMessages
        ) {
          target.comments = target.comments.filter((c) => c.id !== commentId);
          broadcastAll({ type: 'user:updated', user: target });
          scheduleSave();
        }
        return;
      }

      if (eventType === 'chat:switch_room') {
        const roomId = typeof msg.roomId === 'string' ? msg.roomId : '';
        const passwordAttempt = typeof msg.password === 'string' ? msg.password : '';
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        if (room.password && room.password !== passwordAttempt) {
          sendToWs(ws, { type: 'room:password_required', roomId: room.id, error: 'كلمة مرور الروم غير صحيحة' });
          return;
        }
        session.roomId = room.id;
        const roomContest = state.activeContests[room.id];
        sendToWs(ws, {
          type: 'room:switched',
          roomId: room.id,
          messages: state.messages[room.id] || [],
          activeContest: roomContest
            ? {
                id: roomContest.id,
                roomId: roomContest.roomId,
                type: roomContest.type,
                question: roomContest.question,
                prizeCoins: roomContest.prizeCoins,
                createdBy: roomContest.createdBy,
                createdAt: roomContest.createdAt,
              }
            : null,
          contestWinners: state.contestWinners,
        });
        return;
      }

      if (eventType === 'rewards:buy_item') {
        const itemKey = typeof msg.itemKey === 'string' ? msg.itemKey.trim() : '';
        if (!itemKey) return;
        const price = getItemPrice(itemKey);
        const alreadyOwned = isItemUnlocked(currentUser, itemKey);
        const currentCoins =
          typeof currentUser.coins === 'number' ? currentUser.coins : INITIAL_USER_COINS;

        if (!alreadyOwned) {
          if (currentCoins < price) {
            sendToWs(ws, {
              type: 'error',
              message: `رصيدك غير كافٍ (${currentCoins} كوينز) — المطلوب ${price} كوينز`,
            });
            return;
          }
          currentUser.coins = currentCoins - price;
          currentUser.unlockedItems = [...(currentUser.unlockedItems || []), itemKey];
        }

        // Auto-equip purchased or owned item
        if (itemKey.startsWith('theme:')) {
          currentUser.nameThemeId = itemKey.slice('theme:'.length);
        } else if (itemKey.startsWith('font:')) {
          currentUser.nameFontId = itemKey.slice('font:'.length);
        } else if (itemKey.startsWith('frame:')) {
          currentUser.nameFrameId = itemKey.slice('frame:'.length);
        } else if (itemKey.startsWith('text:')) {
          currentUser.customTextColor = itemKey.slice('text:'.length);
        } else if (itemKey.startsWith('bubble:')) {
          currentUser.customBubbleColor = itemKey.slice('bubble:'.length);
        }

        broadcastAll({ type: 'user:updated', user: currentUser });
        sendToWs(ws, {
          type: 'rewards:bought',
          itemKey,
          coins: currentUser.coins ?? currentCoins,
        });
        scheduleSave();
        return;
      }

      if (eventType === 'rewards:spin_wheel') {
        const nowTs = Date.now();
        const lastSpin = currentUser.lastLuckSpinAt || 0;
        const remainingMs = WHEEL_COOLDOWN_MS - (nowTs - lastSpin);
        if (remainingMs > 0) {
          const secs = Math.ceil(remainingMs / 1000);
          sendToWs(ws, {
            type: 'error',
            message: `انتظر ${secs} ثانية قبل لفة الحظ القادمة`,
          });
          return;
        }

        const totalWeight = LUCK_WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
        let roll = Math.random() * totalWeight;
        let chosen = LUCK_WHEEL_SEGMENTS[0];
        for (const seg of LUCK_WHEEL_SEGMENTS) {
          roll -= seg.weight;
          if (roll <= 0) {
            chosen = seg;
            break;
          }
        }

        const currentCoins =
          typeof currentUser.coins === 'number' ? currentUser.coins : INITIAL_USER_COINS;
        currentUser.coins = currentCoins + chosen.coins;
        currentUser.lastLuckSpinAt = nowTs;
        broadcastAll({ type: 'user:updated', user: currentUser });
        sendToWs(ws, {
          type: 'rewards:wheel_result',
          segmentIndex: chosen.index,
          coinsWon: chosen.coins,
          label: chosen.label,
          newBalance: currentUser.coins,
          nextSpinAt: nowTs + WHEEL_COOLDOWN_MS,
        });

        if (chosen.coins >= 200) {
          const sysMsg: ChatMessage = {
            id: crypto.randomUUID(),
            roomId: session.roomId,
            senderId: 'system',
            senderName: '🎡 عجلة الحظ',
            senderAvatar: '',
            senderRankId: 'site_owner',
            senderRankName: 'الجوائز والحظ',
            bubbleColor: '#78350f',
            textColor: '#fde047',
            type: 'system',
            text: `🎉 مبروك لـ ${currentUser.name}! ربح ${chosen.coins} كوينز 🪙 من عجلة الحظ الفرعونية!`,
            reactions: {},
            createdAt: Date.now(),
          };
          if (!state.messages[session.roomId]) state.messages[session.roomId] = [];
          state.messages[session.roomId].push(sysMsg);
          broadcastRoom(session.roomId, { type: 'chat:message', message: sysMsg });
        }
        scheduleSave();
        return;
      }

      if (eventType === 'rewards:answer_contest') {
        const answerText = sanitizeText(msg.answer, 200);
        const contest = state.activeContests[session.roomId];
        if (!contest) {
          sendToWs(ws, { type: 'error', message: 'لا توجد مسابقة نشطة حالياً في هذا الروم' });
          return;
        }
        if (
          answerText &&
          contest.answer &&
          normalizeArabicAnswer(answerText) === normalizeArabicAnswer(contest.answer)
        ) {
          awardContestWin(currentUser, session.roomId, contest);
        } else {
          sendToWs(ws, { type: 'error', message: 'إجابة غير صحيحة، حاول مرة أخرى!' });
        }
        return;
      }

      if (eventType === 'chat:send') {
        const room = state.rooms.find((r) => r.id === session.roomId) || state.rooms[0];
        if (!room) return;

        const rank = getRank(currentUser.rankId);
        if (currentUser.isMuted) {
          sendToWs(ws, {
            type: 'error',
            message: currentUser.muteReason
              ? `أنت مكتوم: ${currentUser.muteReason}`
              : 'أنت مكتوم ولا يمكنك الإرسال حالياً',
          });
          return;
        }

        if (room.isLocked && !rank.permissions.canManageRooms) {
          sendToWs(ws, { type: 'error', message: 'الروم مغلق حالياً من قبل الإدارة' });
          return;
        }

        if (room.slowModeSeconds > 0 && !rank.permissions.canMute) {
          const prev = lastMessageTime.get(`${currentUser.id}:${room.id}`) || 0;
          const elapsed = (Date.now() - prev) / 1000;
          if (elapsed < room.slowModeSeconds) {
            const wait = Math.ceil(room.slowModeSeconds - elapsed);
            sendToWs(ws, { type: 'error', message: `الوضع البطيء مفعل: انتظر ${wait} ثانية` });
            return;
          }
        }

        const msgType =
          msg.msgType === 'image' || msg.msgType === 'video' || msg.msgType === 'audio'
            ? msg.msgType
            : 'text';
        const text = sanitizeText(msg.text, 1200);
        const mediaUrl = typeof msg.mediaUrl === 'string' ? msg.mediaUrl : '';

        if (msgType === 'image' && !room.allowPhotos) {
          sendToWs(ws, { type: 'error', message: 'إرسال الصور معطل في هذا الروم' });
          return;
        }
        if (msgType === 'video' && !room.allowVideos) {
          sendToWs(ws, { type: 'error', message: 'إرسال الفيديو معطل في هذا الروم' });
          return;
        }
        if (msgType === 'audio' && !room.allowVoice) {
          sendToWs(ws, { type: 'error', message: 'إرسال الصوت معطل في هذا الروم' });
          return;
        }
        if (msgType === 'text' && !text) return;
        if (msgType !== 'text' && !isValidMediaUrl(mediaUrl)) return;

        if (room.blockLinks && /(https?:\/\/|www\.)/i.test(text) && !rank.permissions.canManageRooms) {
          sendToWs(ws, { type: 'error', message: 'إرسال الروابط ممنوع في هذا الروم' });
          return;
        }

        const filteredText = text;
        if (
          msgType === 'text' &&
          state.botSettings.adminBotEnabled &&
          state.botSettings.autoKickOnProfanity &&
          !currentUser.isBot
        ) {
          const instantReason = checkInstantProfanity(filteredText, room.bannedWords);
          if (instantReason) {
            executeBotKick(currentUser, room.id, instantReason, true);
            return;
          }
        } else if (room.bannedWords.length > 0 && filteredText) {
          for (const word of room.bannedWords) {
            if (word && filteredText.toLowerCase().includes(word.toLowerCase())) {
              sendToWs(ws, { type: 'error', message: 'الرسالة تحتوي على كلمة ممنوعة في هذا الروم' });
              return;
            }
          }
        }

        const bubbleColor = currentUser.customBubbleColor || rank.bubbleColor;
        const textColor = currentUser.customTextColor || '';

        const chatMsg: ChatMessage = {
          id: crypto.randomUUID(),
          roomId: room.id,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatarUrl,
          senderRankId: rank.id,
          senderRankName: rank.enabled ? rank.name : 'عضو',
          bubbleColor,
          textColor,
          type: msgType,
          text: filteredText,
          mediaUrl: mediaUrl || undefined,
          replyTo:
            msg.replyTo &&
            typeof (msg.replyTo as { id?: string }).id === 'string' &&
            typeof (msg.replyTo as { senderName?: string }).senderName === 'string'
              ? {
                  id: (msg.replyTo as { id: string }).id,
                  senderName: sanitizeText((msg.replyTo as { senderName: string }).senderName, 40),
                  text: sanitizeText((msg.replyTo as { text?: string }).text, 80),
                }
              : undefined,
          reactions: {},
          createdAt: Date.now(),
        };

        if (!state.messages[room.id]) state.messages[room.id] = [];
        state.messages[room.id].push(chatMsg);
        if (state.messages[room.id].length > 250) {
          state.messages[room.id] = state.messages[room.id].slice(-250);
        }
        lastMessageTime.set(`${currentUser.id}:${room.id}`, Date.now());
        broadcastRoom(room.id, { type: 'chat:message', message: chatMsg });

        // Check if message answers an active trivia contest OR asks the Question Bot for a question
        if (msgType === 'text' && !currentUser.isBot) {
          const activeContest = state.activeContests[room.id];
          if (
            activeContest &&
            activeContest.answer &&
            normalizeArabicAnswer(filteredText) === normalizeArabicAnswer(activeContest.answer)
          ) {
            awardContestWin(currentUser, room.id, activeContest);
          } else if (
            !activeContest &&
            state.botSettings.quizBotEnabled &&
            (isMessageAddressingBot(
              filteredText,
              QUIZ_BOT_ID,
              state.users[QUIZ_BOT_ID]?.name || state.botSettings.quizBotName,
              chatMsg.replyTo?.senderName,
              ['بوت الاسئله', 'بوت الأسئلة', 'سؤال جديد', 'اسالني', 'اسألني']
            ) ||
              normalizeArabicAnswer(filteredText) === 'سؤال')
          ) {
            askQuestionFromQuizBot(room.id);
          }
        }

        scheduleSave();

        if (msgType === 'text' && !currentUser.isBot) {
          void (async () => {
            try {
              // 1. Admin Bot AI Profanity Guard (immediate kick + delete offending message)
              if (
                state.botSettings.adminBotEnabled &&
                state.botSettings.autoKickOnProfanity &&
                /\p{L}/u.test(filteredText)
              ) {
                const judgment = await moderateMessageWithGemini(filteredText);
                if (judgment.isOffensive) {
                  state.messages[room.id] = (state.messages[room.id] || []).filter(
                    (m) => m.id !== chatMsg.id
                  );
                  broadcastRoom(room.id, {
                    type: 'chat:deleted',
                    roomId: room.id,
                    messageId: chatMsg.id,
                  });
                  executeBotKick(currentUser, room.id, judgment.reason, true);
                  return;
                }
              }

              // Stop if user left or was kicked
              if (!state.users[currentUser.id]?.isOnline) return;

              const adminBot = state.users[ADMIN_BOT_ID];
              const socialBot = state.users[SOCIAL_BOT_ID];

              // 2. Admin Bot Interactive Supervision Assistant
              if (state.botSettings.adminBotEnabled && adminBot) {
                const addressedAdmin = isMessageAddressingBot(
                  filteredText,
                  ADMIN_BOT_ID,
                  adminBot.name,
                  chatMsg.replyTo?.senderName,
                  ['بوت الاداره', 'بوت الإدارة', 'الحارس', 'يا حارس']
                );
                if (addressedAdmin) {
                  const senderHasModPower =
                    rank.permissions.canKick ||
                    rank.permissions.canMute ||
                    rank.permissions.canBan ||
                    rank.permissions.canDeleteMessages ||
                    rank.permissions.canPinMessages ||
                    rank.permissions.canManageRooms;

                  if (!senderHasModPower) {
                    sendBotRoomMessage(
                      ADMIN_BOT_ID,
                      room.id,
                      '🛡️ الأوامر الإدارية مخصصة للمشرفين والإدارة فقط، وأنا أراقب الروم تلقائياً لمنع أي لفظ خارج.',
                      { id: chatMsg.id, senderName: chatMsg.senderName, text: chatMsg.text }
                    );
                    return;
                  }

                  const onlineUserNames = Object.values(state.users)
                    .filter((u) => u.isOnline && !u.isBot)
                    .map((u) => u.name);

                  const parsed = await parseAdminBotCommandWithGemini({
                    adminBotName: adminBot.name,
                    issuerName: currentUser.name,
                    text: filteredText,
                    onlineUserNames,
                  });

                  const targetUser = parsed.targetName
                    ? findUserByNameQuery(parsed.targetName)
                    : undefined;
                  let clearedRoom = false;
                  let actionResultNote = parsed.reply;

                  if (parsed.action === 'kick') {
                    if (targetUser) {
                      executeBotKick(
                        targetUser,
                        room.id,
                        parsed.detail || `بأمر المشرف ${currentUser.name}`,
                        false
                      );
                    } else {
                      actionResultNote = `لم أتمكن من العثور على عضو باسم "${parsed.targetName || 'غير محدد'}" لطرده.`;
                    }
                  } else if (parsed.action === 'mute') {
                    if (targetUser) {
                      targetUser.isMuted = true;
                      targetUser.muteReason = parsed.detail || `كتم بواسطة ${adminBot.name}`;
                      broadcastAll({ type: 'user:updated', user: targetUser });
                      addAdminLog('كتم (بوت الإدارة)', adminBot.name, targetUser.muteReason, targetUser.name);
                    } else {
                      actionResultNote = `لم أجد عضواً باسم "${parsed.targetName || 'غير محدد'}" لكتمه.`;
                    }
                  } else if (parsed.action === 'unmute') {
                    if (targetUser) {
                      targetUser.isMuted = false;
                      targetUser.muteReason = '';
                      broadcastAll({ type: 'user:updated', user: targetUser });
                      addAdminLog('فك كتم (بوت الإدارة)', adminBot.name, 'فك الكتم', targetUser.name);
                    } else {
                      actionResultNote = `لم أجد عضواً باسم "${parsed.targetName || 'غير محدد'}".`;
                    }
                  } else if (parsed.action === 'ban') {
                    if (targetUser) {
                      targetUser.isBanned = true;
                      targetUser.banReason = parsed.detail || `حظر بواسطة ${adminBot.name}`;
                      targetUser.isOnline = false;
                      sendToUser(targetUser.id, { type: 'user:banned', reason: targetUser.banReason });
                      for (const client of clients) {
                        if (client.userId === targetUser.id) client.userId = null;
                      }
                      broadcastAll({ type: 'user:updated', user: targetUser });
                      addAdminLog('حظر (بوت الإدارة)', adminBot.name, targetUser.banReason, targetUser.name);
                    } else {
                      actionResultNote = `لم أجد عضواً باسم "${parsed.targetName || 'غير محدد'}" لحظرِه.`;
                    }
                  } else if (parsed.action === 'unban') {
                    if (targetUser) {
                      targetUser.isBanned = false;
                      targetUser.banReason = '';
                      broadcastAll({ type: 'user:updated', user: targetUser });
                      addAdminLog('فك حظر (بوت الإدارة)', adminBot.name, 'تم رفع الحظر', targetUser.name);
                    }
                  } else if (parsed.action === 'clear_room') {
                    state.messages[room.id] = [];
                    broadcastRoom(room.id, { type: 'chat:cleared', roomId: room.id });
                    addAdminLog('مسح الروم (بوت الإدارة)', adminBot.name, `مسح رسائل ${room.name}`);
                    clearedRoom = true;
                  } else if (parsed.action === 'lock_room') {
                    room.isLocked = true;
                    broadcastAll({ type: 'room:updated', room: sanitizeRoomForClient(room) });
                    addAdminLog('قفل الروم (بوت الإدارة)', adminBot.name, `تم قفل ${room.name}`);
                  } else if (parsed.action === 'unlock_room') {
                    room.isLocked = false;
                    broadcastAll({ type: 'room:updated', room: sanitizeRoomForClient(room) });
                    addAdminLog('فتح الروم (بوت الإدارة)', adminBot.name, `تم فتح ${room.name}`);
                  } else if (parsed.action === 'pin_message') {
                    room.pinnedMessage = sanitizeText(parsed.detail || filteredText, 300);
                    broadcastAll({ type: 'room:updated', room: sanitizeRoomForClient(room) });
                    addAdminLog('تثبيت رسالة (بوت الإدارة)', adminBot.name, room.pinnedMessage);
                  }

                  scheduleSave();
                  sendBotRoomMessage(
                    ADMIN_BOT_ID,
                    room.id,
                    `🛡️ ${actionResultNote}`,
                    clearedRoom
                      ? undefined
                      : { id: chatMsg.id, senderName: chatMsg.senderName, text: chatMsg.text }
                  );
                  return;
                }
              }

              // 3. Human-like Social Bot Reply
              if (state.botSettings.socialBotEnabled && socialBot) {
                const addressedSocial = isMessageAddressingBot(
                  filteredText,
                  SOCIAL_BOT_ID,
                  socialBot.name,
                  chatMsg.replyTo?.senderName,
                  ['يا بوت', 'بوت الدردشة', 'بوت السوالف']
                );
                const now = Date.now();
                const lastAutoReply = lastSocialReplyByRoom.get(room.id) || 0;
                const cooldownMs = state.botSettings.socialReplyMode === 'always' ? 2000 : 15000;
                const shouldReply = addressedSocial || now - lastAutoReply >= cooldownMs;

                if (shouldReply) {
                  lastSocialReplyByRoom.set(room.id, now);
                  const replyText = await generateHumanBotReply({
                    botName: socialBot.name,
                    roomName: room.name,
                    senderName: currentUser.name,
                    userMessage: filteredText,
                    recentMessages: state.messages[room.id] || [],
                  });
                  if (replyText && state.users[currentUser.id]?.isOnline) {
                    sendBotRoomMessage(SOCIAL_BOT_ID, room.id, replyText, {
                      id: chatMsg.id,
                      senderName: chatMsg.senderName,
                      text: chatMsg.text,
                    });
                  }
                }
              }
            } catch (err) {
              notifyGeminiError(currentUser.id, err);
            }
          })();
        }
        return;
      }

      if (eventType === 'chat:react') {
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        const emoji = sanitizeText(msg.emoji, 10);
        if (!messageId || !emoji) return;
        const roomMsgs = state.messages[session.roomId] || [];
        const targetMsg = roomMsgs.find((m) => m.id === messageId);
        if (!targetMsg) return;
        if (!targetMsg.reactions) targetMsg.reactions = {};
        const list = targetMsg.reactions[emoji] || [];
        if (list.includes(currentUser.id)) {
          targetMsg.reactions[emoji] = list.filter((id) => id !== currentUser.id);
          if (targetMsg.reactions[emoji].length === 0) delete targetMsg.reactions[emoji];
        } else {
          targetMsg.reactions[emoji] = [...list, currentUser.id];
        }
        broadcastRoom(session.roomId, {
          type: 'chat:reaction',
          roomId: session.roomId,
          messageId,
          reactions: targetMsg.reactions,
        });
        scheduleSave();
        return;
      }

      if (eventType === 'chat:delete') {
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        const roomMsgs = state.messages[session.roomId] || [];
        const targetMsg = roomMsgs.find((m) => m.id === messageId);
        if (!targetMsg) return;
        const rank = getRank(currentUser.rankId);
        if (targetMsg.senderId !== currentUser.id && !rank.permissions.canDeleteMessages) {
          sendToWs(ws, { type: 'error', message: 'لا تملك صلاحية حذف هذه الرسالة' });
          return;
        }
        state.messages[session.roomId] = roomMsgs.filter((m) => m.id !== messageId);
        broadcastRoom(session.roomId, {
          type: 'chat:deleted',
          roomId: session.roomId,
          messageId,
        });
        scheduleSave();
        return;
      }

      if (eventType === 'private:send') {
        const toId = typeof msg.toId === 'string' ? msg.toId : '';
        const target = state.users[toId];
        if (!target) return;
        const room = state.rooms.find((r) => r.id === session.roomId) || state.rooms[0];
        if (room && !room.allowPrivateChat) {
          sendToWs(ws, { type: 'error', message: 'المحادثات الخاصة معطلة من الإدارة' });
          return;
        }
        if (currentUser.isMuted) {
          sendToWs(ws, { type: 'error', message: 'أنت مكتوم ولا يمكنك إرسال رسائل خاصة' });
          return;
        }
        if (target.privateChatSetting === 'deny') {
          sendToWs(ws, { type: 'error', message: 'هذا العضو أغلق الرسائل الخاصة' });
          return;
        }
        const pmType =
          msg.msgType === 'image' || msg.msgType === 'video' || msg.msgType === 'audio'
            ? msg.msgType
            : 'text';
        const text = sanitizeText(msg.text, 1000);
        const mediaUrl = typeof msg.mediaUrl === 'string' ? msg.mediaUrl : '';
        if (pmType === 'text' && !text) return;
        if (pmType !== 'text' && !isValidMediaUrl(mediaUrl)) return;

        if (
          pmType === 'text' &&
          state.botSettings.adminBotEnabled &&
          state.botSettings.autoKickOnProfanity &&
          !currentUser.isBot
        ) {
          const instantReason = checkInstantProfanity(text, room?.bannedWords || []);
          if (instantReason) {
            executeBotKick(currentUser, session.roomId, instantReason, true);
            return;
          }
        }

        const rank = getRank(currentUser.rankId);
        const bubbleColor = currentUser.customBubbleColor || rank.bubbleColor;
        const textColor = currentUser.customTextColor || '';

        const pm: PrivateMessage = {
          id: crypto.randomUUID(),
          fromId: currentUser.id,
          toId: target.id,
          fromName: currentUser.name,
          fromAvatar: currentUser.avatarUrl,
          senderRankId: rank.id,
          senderRankName: rank.enabled ? rank.name : 'عضو',
          bubbleColor,
          textColor,
          type: pmType,
          text,
          mediaUrl: mediaUrl || undefined,
          replyTo:
            msg.replyTo &&
            typeof (msg.replyTo as { id?: string }).id === 'string' &&
            typeof (msg.replyTo as { senderName?: string }).senderName === 'string'
              ? {
                  id: (msg.replyTo as { id: string }).id,
                  senderName: sanitizeText((msg.replyTo as { senderName: string }).senderName, 40),
                  text: sanitizeText((msg.replyTo as { text?: string }).text, 80),
                }
              : undefined,
          reactions: {},
          read: false,
          createdAt: Date.now(),
        };
        state.privateMessages.push(pm);
        if (state.privateMessages.length > 500) {
          state.privateMessages = state.privateMessages.slice(-500);
        }
        sendToUser(currentUser.id, { type: 'private:message', message: pm });
        if (target.id !== currentUser.id) {
          sendToUser(target.id, { type: 'private:message', message: pm });
        }
        scheduleSave();

        // Private chat AI bot replies + profanity check
        if (pmType === 'text' && !currentUser.isBot) {
          void (async () => {
            try {
              if (state.botSettings.adminBotEnabled && state.botSettings.autoKickOnProfanity) {
                const judgment = await moderateMessageWithGemini(text);
                if (judgment.isOffensive) {
                  state.privateMessages = state.privateMessages.filter((x) => x.id !== pm.id);
                  sendToUser(currentUser.id, { type: 'private:deleted', messageId: pm.id });
                  sendToUser(target.id, { type: 'private:deleted', messageId: pm.id });
                  executeBotKick(currentUser, session.roomId, judgment.reason, true);
                  return;
                }
              }

              if (!state.users[currentUser.id]?.isOnline) return;

              if (target.id === SOCIAL_BOT_ID && state.botSettings.socialBotEnabled) {
                const history = state.privateMessages
                  .filter(
                    (x) =>
                      (x.fromId === currentUser.id && x.toId === SOCIAL_BOT_ID) ||
                      (x.fromId === SOCIAL_BOT_ID && x.toId === currentUser.id)
                  )
                  .slice(-8)
                  .map(
                    (x) =>
                      ({
                        senderName: x.fromName,
                        text: x.text,
                      }) as ChatMessage
                  );
                const replyText = await generateHumanBotReply({
                  botName: target.name,
                  roomName: room?.name || 'الخاص',
                  senderName: currentUser.name,
                  userMessage: text,
                  recentMessages: history,
                  isPrivate: true,
                });
                if (replyText) {
                  const botRank = getRank(target.rankId);
                  const bColor = target.customBubbleColor || botRank.bubbleColor;
                  const tColor = bColor.toLowerCase() === '#ffffff' ? '#000000' : botRank.textColor;
                  const botPm: PrivateMessage = {
                    id: crypto.randomUUID(),
                    fromId: target.id,
                    toId: currentUser.id,
                    fromName: target.name,
                    fromAvatar: target.avatarUrl,
                    senderRankId: botRank.id,
                    senderRankName: botRank.enabled ? botRank.name : 'عضو',
                    bubbleColor: bColor,
                    textColor: tColor,
                    type: 'text',
                    text: sanitizeText(replyText, 1000),
                    reactions: {},
                    read: false,
                    createdAt: Date.now(),
                  };
                  state.privateMessages.push(botPm);
                  sendToUser(currentUser.id, { type: 'private:message', message: botPm });
                  scheduleSave();
                }
              } else if (target.id === ADMIN_BOT_ID && state.botSettings.adminBotEnabled) {
                const botRank = getRank(target.rankId);
                const bColor = target.customBubbleColor || botRank.bubbleColor;
                const tColor = bColor.toLowerCase() === '#ffffff' ? '#000000' : botRank.textColor;
                const botPm: PrivateMessage = {
                  id: crypto.randomUUID(),
                  fromId: target.id,
                  toId: currentUser.id,
                  fromName: target.name,
                  fromAvatar: target.avatarUrl,
                  senderRankId: botRank.id,
                  senderRankName: botRank.enabled ? botRank.name : 'عضو',
                  bubbleColor: bColor,
                  textColor: tColor,
                  type: 'text',
                  text: '🛡️ أهلاً بك! يمكنك مخاطبتي في الروم العام للأوامر الإدارية (مثل: اطرد، اكتم، احظر، امسح الشات، اقفل الروم)، كما أقوم تلقائياً بطرد أي شخص يتلفظ بألفاظ خارجة فوراً.',
                  reactions: {},
                  read: false,
                  createdAt: Date.now(),
                };
                state.privateMessages.push(botPm);
                sendToUser(currentUser.id, { type: 'private:message', message: botPm });
                scheduleSave();
              }
            } catch (err) {
              notifyGeminiError(currentUser.id, err);
            }
          })();
        }
        return;
      }

      if (eventType === 'private:react') {
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        const emoji = sanitizeText(msg.emoji, 10);
        if (!messageId || !emoji) return;
        const targetMsg = state.privateMessages.find(
          (pm) =>
            pm.id === messageId &&
            (pm.fromId === currentUser.id || pm.toId === currentUser.id)
        );
        if (!targetMsg) return;
        if (!targetMsg.reactions) targetMsg.reactions = {};
        const list = targetMsg.reactions[emoji] || [];
        if (list.includes(currentUser.id)) {
          targetMsg.reactions[emoji] = list.filter((id) => id !== currentUser.id);
          if (targetMsg.reactions[emoji].length === 0) delete targetMsg.reactions[emoji];
        } else {
          targetMsg.reactions[emoji] = [...list, currentUser.id];
        }
        const payload = {
          type: 'private:reaction',
          messageId,
          reactions: targetMsg.reactions,
        };
        sendToUser(targetMsg.fromId, payload);
        if (targetMsg.toId !== targetMsg.fromId) {
          sendToUser(targetMsg.toId, payload);
        }
        scheduleSave();
        return;
      }

      if (eventType === 'private:delete') {
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        const targetMsg = state.privateMessages.find((pm) => pm.id === messageId);
        if (!targetMsg) return;
        if (targetMsg.fromId !== currentUser.id && targetMsg.toId !== currentUser.id) return;
        state.privateMessages = state.privateMessages.filter((pm) => pm.id !== messageId);
        const payload = { type: 'private:deleted', messageId };
        sendToUser(targetMsg.fromId, payload);
        if (targetMsg.toId !== targetMsg.fromId) {
          sendToUser(targetMsg.toId, payload);
        }
        scheduleSave();
        return;
      }
    });

    ws.on('close', () => {
      clients.delete(session);
      if (session.userId && state.users[session.userId]) {
        const stillConnected = Array.from(clients).some((c) => c.userId === session.userId);
        if (!stillConnected) {
          state.users[session.userId].isOnline = false;
          state.users[session.userId].lastSeen = Date.now();
          broadcastAll({ type: 'user:updated', user: state.users[session.userId] });
          scheduleSave();
        }
      }
    });
  });

  // Automatic Question Bot Scheduler: posts a new question periodically in active rooms
  setInterval(() => {
    if (!state.botSettings.quizBotEnabled) return;
    const intervalMs = Math.max(20, state.botSettings.quizIntervalSeconds || 90) * 1000;
    const nowTs = Date.now();
    for (const room of state.rooms) {
      if (room.isLocked) continue;
      if (state.activeContests[room.id]) continue;
      const hasHumanOnline = Array.from(clients).some(
        (c) => c.roomId === room.id && c.userId && state.users[c.userId] && !state.users[c.userId].isBot
      );
      if (!hasHumanOnline) continue;
      const lastAsked = lastQuizAskedAtByRoom.get(room.id) || 0;
      if (nowTs - lastAsked >= intervalMs) {
        askQuestionFromQuizBot(room.id);
      }
    }
  }, 15000);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chat server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
