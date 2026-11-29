export type RankId =
  | 'member'
  | 'vip'
  | 'admin_member'
  | 'royal'
  | 'legendary'
  | 'mod'
  | 'admin_mod'
  | 'general_mod'
  | 'manager'
  | 'admin_manager'
  | 'general_manager'
  | 'chat_owner'
  | 'site_owner';

export interface RankPermissions {
  canKick: boolean;
  canMute: boolean;
  canBan: boolean;
  canDeleteMessages: boolean;
  canPinMessages: boolean;
  canManageRooms: boolean;
  canManageRanks: boolean;
}

export interface RankConfig {
  id: RankId;
  name: string;
  order: number;
  enabled: boolean;
  bubbleColor: string;
  textColor: string;
  badgeColor: string;
  permissions: RankPermissions;
}

export type CommentSetting = 'all' | 'members' | 'none';
export type PrivateChatSetting = 'allow' | 'deny';
export type NotificationSetting = 'icon_only' | 'sound_and_icon' | 'none';

export interface MediaItem {
  id: string;
  url: string;
  caption?: string;
  createdAt: number;
}

export interface ProfileComment {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  status: string;
  avatarUrl: string;
  birthDate: string;
  gender: string;
  commentSetting: CommentSetting;
  privateChatSetting: PrivateChatSetting;
  notificationSetting: NotificationSetting;
  rankId: RankId;
  customBubbleColor?: string;
  nameThemeId?: string;
  nameFontId?: string;
  nameFrameId?: string;
  customTextColor?: string;
  coins?: number;
  unlockedItems?: string[];
  lastLuckSpinAt?: number;
  contestWins?: number;
  stars: number;
  starredBy: string[];
  photos: MediaItem[];
  videos: MediaItem[];
  comments: ProfileComment[];
  isOnline: boolean;
  isMuted: boolean;
  muteReason?: string;
  isBanned: boolean;
  banReason?: string;
  isBot?: boolean;
  createdAt: number;
  lastSeen: number;
}

export const SOCIAL_BOT_ID = 'bot-social-friend';
export const ADMIN_BOT_ID = 'bot-admin-guardian';
export const QUIZ_BOT_ID = 'bot-quiz-master';

export interface BotSettings {
  socialBotEnabled: boolean;
  socialBotName: string;
  adminBotEnabled: boolean;
  adminBotName: string;
  autoKickOnProfanity: boolean;
  socialReplyMode: 'always' | 'smart';
  quizBotEnabled: boolean;
  quizBotName: string;
  quizIntervalSeconds: number;
  quizPrizeCoins: number;
}

export interface ChatRoom {
  id: string;
  name: string;
  topic: string;
  pinnedMessage: string;
  isLocked: boolean;
  password?: string;
  hasPassword?: boolean;
  slowModeSeconds: number;
  maxUsers: number;
  allowPhotos: boolean;
  allowVideos: boolean;
  allowEmojis: boolean;
  allowVoice: boolean;
  allowPrivateChat: boolean;
  blockLinks: boolean;
  bannedWords: string[];
  backgroundColor: string;
  accentColor: string;
  fontSize: 'sm' | 'base' | 'lg';
}

export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'system';

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRankId: RankId;
  senderRankName: string;
  bubbleColor: string;
  textColor: string;
  type: MessageType;
  text: string;
  mediaUrl?: string;
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  reactions?: Record<string, string[]>;
  createdAt: number;
}

export interface PrivateMessage {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  fromAvatar: string;
  senderRankId?: RankId;
  senderRankName?: string;
  bubbleColor?: string;
  textColor?: string;
  type: 'text' | 'image' | 'video' | 'audio';
  text: string;
  mediaUrl?: string;
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  reactions?: Record<string, string[]>;
  read: boolean;
  createdAt: number;
}

export interface AdminLogEntry {
  id: string;
  action: string;
  actorName: string;
  targetName?: string;
  details: string;
  createdAt: number;
}

export interface ActiveContest {
  id: string;
  roomId: string;
  type: 'trivia' | 'raffle';
  question: string;
  answer?: string;
  prizeCoins: number;
  createdBy: string;
  createdAt: number;
}

export interface ContestWinnerEntry {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  question: string;
  answer: string;
  prizeCoins: number;
  starsGained: number;
  totalWins: number;
  createdAt: number;
}

export const DEFAULT_RANKS: RankConfig[] = [
  {
    id: 'member',
    name: 'عضو',
    order: 1,
    enabled: true,
    bubbleColor: '#262626',
    textColor: '#ffffff',
    badgeColor: '#d4d4d4',
    permissions: {
      canKick: false,
      canMute: false,
      canBan: false,
      canDeleteMessages: false,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'vip',
    name: 'عضو مميز',
    order: 2,
    enabled: true,
    bubbleColor: '#117ea1',
    textColor: '#ffffff',
    badgeColor: '#60a5fa',
    permissions: {
      canKick: false,
      canMute: false,
      canBan: false,
      canDeleteMessages: false,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'admin_member',
    name: 'عضو اداري',
    order: 3,
    enabled: true,
    bubbleColor: '#e1eff6',
    textColor: '#0284c7',
    badgeColor: '#22d3ee',
    permissions: {
      canKick: false,
      canMute: true,
      canBan: false,
      canDeleteMessages: false,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'royal',
    name: 'عضو ملكي',
    order: 4,
    enabled: true,
    bubbleColor: '#f5d8dc',
    textColor: '#c81e1e',
    badgeColor: '#c084fc',
    permissions: {
      canKick: false,
      canMute: false,
      canBan: false,
      canDeleteMessages: false,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'legendary',
    name: 'عضو اسطوري',
    order: 5,
    enabled: true,
    bubbleColor: '#ededed',
    textColor: '#171717',
    badgeColor: '#fbbf24',
    permissions: {
      canKick: false,
      canMute: false,
      canBan: false,
      canDeleteMessages: false,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'mod',
    name: 'مشرف',
    order: 6,
    enabled: true,
    bubbleColor: '#117ea1',
    textColor: '#ffffff',
    badgeColor: '#34d399',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: false,
      canDeleteMessages: true,
      canPinMessages: false,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'admin_mod',
    name: 'مشرف اداري',
    order: 7,
    enabled: true,
    bubbleColor: '#262626',
    textColor: '#ffffff',
    badgeColor: '#2dd4bf',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: false,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'general_mod',
    name: 'مشرف عام',
    order: 8,
    enabled: true,
    bubbleColor: '#e1eff6',
    textColor: '#0284c7',
    badgeColor: '#4ade80',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: false,
      canManageRanks: false,
    },
  },
  {
    id: 'manager',
    name: 'مدير',
    order: 9,
    enabled: true,
    bubbleColor: '#f5d8dc',
    textColor: '#c81e1e',
    badgeColor: '#fb923c',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: false,
    },
  },
  {
    id: 'admin_manager',
    name: 'مدير اداري',
    order: 10,
    enabled: true,
    bubbleColor: '#117ea1',
    textColor: '#ffffff',
    badgeColor: '#f87171',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: true,
    },
  },
  {
    id: 'general_manager',
    name: 'مدير عام',
    order: 11,
    enabled: true,
    bubbleColor: '#262626',
    textColor: '#ffffff',
    badgeColor: '#f472b6',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: true,
    },
  },
  {
    id: 'chat_owner',
    name: 'صاحب دردشه',
    order: 12,
    enabled: true,
    bubbleColor: '#f5d8dc',
    textColor: '#c81e1e',
    badgeColor: '#facc15',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: true,
    },
  },
  {
    id: 'site_owner',
    name: 'صاحب موقع',
    order: 13,
    enabled: true,
    bubbleColor: '#ededed',
    textColor: '#171717',
    badgeColor: '#fde047',
    permissions: {
      canKick: true,
      canMute: true,
      canBan: true,
      canDeleteMessages: true,
      canPinMessages: true,
      canManageRooms: true,
      canManageRanks: true,
    },
  },
];

export const BUBBLE_COLOR_PRESETS = [
  '#262626',
  '#117ea1',
  '#ededed',
  '#e1eff6',
  '#f5d8dc',
];

export const COMMENT_SETTING_LABELS: Record<CommentSetting, string> = {
  all: 'اسمح للجميع بالتعليق',
  members: 'السماح للأعضاء فقط',
  none: 'عدم السماح بالتعليق',
};

export const PRIVATE_CHAT_LABELS: Record<PrivateChatSetting, string> = {
  allow: 'السماح بالخاص',
  deny: 'عدم السماح بالخاص',
};

export const NOTIFICATION_LABELS: Record<NotificationSetting, string> = {
  icon_only: 'ايقونة فقط',
  sound_and_icon: 'صوت وايقونة',
  none: 'ايقاف الاشعارات',
};
