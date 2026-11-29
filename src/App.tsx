import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { ChatRoomScreen } from './components/ChatRoomScreen';
import { PrivateChatModal } from './components/PrivateChatModal';
import { ProfileSetupScreen } from './components/ProfileSetupScreen';
import { ProfileViewerScreen } from './components/ProfileViewerScreen';
import { RewardsLuckModal, type WheelSpinResult } from './components/RewardsLuckModal';
import { INITIAL_USER_COINS } from './constants/rewardsCatalog';
import {
  DEFAULT_RANKS,
  type ActiveContest,
  type AdminLogEntry,
  type BotSettings,
  type ChatMessage,
  type ChatRoom,
  type ContestWinnerEntry,
  type PrivateMessage,
  type RankConfig,
  type UserProfile,
} from './types';
import { playNotificationChime } from './utils/media';

type ActiveScreen = 'setup' | 'profile-view' | 'chat';

const STORAGE_KEY = 'arabic_chat_profile_draft_v1';
const REGISTERED_KEY = 'arabic_chat_registered_v1';
const LAST_ROOM_KEY = 'arabic_chat_last_room_v1';

function isRegisteredInStorage(profile: UserProfile): boolean {
  try {
    return localStorage.getItem(REGISTERED_KEY) === 'true' && profile.name.trim().length > 0;
  } catch {
    return false;
  }
}

function getInitialRoomId(): string {
  try {
    return localStorage.getItem(LAST_ROOM_KEY) || 'main-room';
  } catch {
    return 'main-room';
  }
}

function generateFallbackId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function createDefaultProfile(): UserProfile {
  let savedRaw: string | null = null;
  try {
    savedRaw = localStorage.getItem(STORAGE_KEY);
  } catch {
    savedRaw = null;
  }
  if (savedRaw) {
    try {
      const parsed = JSON.parse(savedRaw) as Partial<UserProfile>;
      if (parsed.id) {
        return {
          id: parsed.id,
          name: parsed.name || '',
          status: parsed.status || '',
          avatarUrl: parsed.avatarUrl || '',
          birthDate: parsed.birthDate || '',
          gender: parsed.gender || '',
          commentSetting: parsed.commentSetting || 'all',
          privateChatSetting: parsed.privateChatSetting || 'allow',
          notificationSetting: parsed.notificationSetting || 'icon_only',
          rankId: parsed.rankId || 'member',
          customBubbleColor: parsed.customBubbleColor || '',
          nameThemeId: parsed.nameThemeId || 'classic',
          nameFontId: parsed.nameFontId || 'cairo',
          nameFrameId: parsed.nameFrameId || 'none',
          customTextColor: parsed.customTextColor || '',
          coins: parsed.coins ?? INITIAL_USER_COINS,
          unlockedItems: parsed.unlockedItems || [],
          lastLuckSpinAt: parsed.lastLuckSpinAt || 0,
          stars: parsed.stars || 0,
          starredBy: parsed.starredBy || [],
          photos: parsed.photos || [],
          videos: parsed.videos || [],
          comments: parsed.comments || [],
          isOnline: true,
          isMuted: false,
          isBanned: false,
          createdAt: parsed.createdAt || Date.now(),
          lastSeen: Date.now(),
        };
      }
    } catch {
      // Ignore malformed storage
    }
  }
  return {
    id: generateFallbackId(),
    name: '',
    status: '',
    avatarUrl: '',
    birthDate: '',
    gender: '',
    commentSetting: 'all',
    privateChatSetting: 'allow',
    notificationSetting: 'icon_only',
    rankId: 'member',
    customBubbleColor: '',
    nameThemeId: 'classic',
    nameFontId: 'cairo',
    nameFrameId: 'none',
    customTextColor: '',
    coins: INITIAL_USER_COINS,
    unlockedItems: [],
    lastLuckSpinAt: 0,
    stars: 0,
    starredBy: [],
    photos: [],
    videos: [],
    comments: [],
    isOnline: true,
    isMuted: false,
    isBanned: false,
    createdAt: Date.now(),
    lastSeen: Date.now(),
  };
}

const FALLBACK_ROOM: ChatRoom = {
  id: 'main-room',
  name: 'الروم الرئيسي',
  topic: 'أهلاً بكم في غرفة الدردشة العامة',
  pinnedMessage: '',
  isLocked: false,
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
};

export default function App() {
  const [myProfile, setMyProfile] = useState<UserProfile>(createDefaultProfile);
  const [screen, setScreen] = useState<ActiveScreen>(() =>
    isRegisteredInStorage(myProfile) ? 'chat' : 'setup'
  );
  const [returnScreen, setReturnScreen] = useState<ActiveScreen>(() =>
    isRegisteredInStorage(myProfile) ? 'chat' : 'setup'
  );

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [ranks, setRanks] = useState<RankConfig[]>(DEFAULT_RANKS);
  const [rooms, setRooms] = useState<ChatRoom[]>([FALLBACK_ROOM]);
  const [activeRoomId, setActiveRoomId] = useState<string>(getInitialRoomId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLogEntry[]>([]);
  const [botSettings, setBotSettings] = useState<BotSettings>({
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
  });

  // Admin token held strictly in memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<
    'users' | 'ranks' | 'room' | 'rooms' | 'bots' | 'contests' | 'logs'
  >('users');
  const [adminTargetUserId, setAdminTargetUserId] = useState<string | null>(null);

  const [activeContest, setActiveContest] = useState<ActiveContest | null>(null);
  const [contestWinners, setContestWinners] = useState<ContestWinnerEntry[]>([]);
  const [rewardsModalOpen, setRewardsModalOpen] = useState(false);
  const [rewardsInitialTab, setRewardsInitialTab] = useState<'wheel' | 'contests' | 'store'>('wheel');
  const [wheelResult, setWheelResult] = useState<WheelSpinResult | null>(null);

  const [viewedUserId, setViewedUserId] = useState<string | null>(null);
  const [privateChatOpen, setPrivateChatOpen] = useState(false);
  const [privateTargetUser, setPrivateTargetUser] = useState<UserProfile | null>(null);
  const [isRoomAudioMuted, setIsRoomAudioMuted] = useState(false);
  const [roomPasswordPrompt, setRoomPasswordPrompt] = useState<{
    roomId: string;
    error?: string;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState('');
  const [bannedBanner, setBannedBanner] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const shouldReconnectRef = useRef<boolean>(false);
  const screenRef = useRef<ActiveScreen>(screen);
  const profileRef = useRef<UserProfile>(myProfile);
  const activeRoomIdRef = useRef<string>(activeRoomId);
  const audioMutedRef = useRef<boolean>(isRoomAudioMuted);
  const privateTargetIdRef = useRef<string | null>(privateTargetUser?.id || null);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    profileRef.current = myProfile;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(myProfile));
    } catch {
      // Ignore storage quota errors
    }
  }, [myProfile]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
    try {
      localStorage.setItem(LAST_ROOM_KEY, activeRoomId);
    } catch {
      // Ignore storage errors
    }
  }, [activeRoomId]);

  useEffect(() => {
    audioMutedRef.current = isRoomAudioMuted;
  }, [isRoomAudioMuted]);

  useEffect(() => {
    privateTargetIdRef.current = privateTargetUser?.id || null;
  }, [privateTargetUser?.id]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  }, []);

  const sendWs = useCallback((payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  // Connect & maintain WebSocket session
  const connectWebSocket = useCallback(
    (profileToJoin: UserProfile, targetScreen?: ActiveScreen) => {
      shouldReconnectRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendWs({
          type: 'auth:join',
          profile: profileToJoin,
          roomId: activeRoomIdRef.current,
        });
        if (targetScreen) setScreen(targetScreen);
        return;
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.CONNECTING) {
        if (targetScreen) setScreen(targetScreen);
        return;
      }

      setIsConnecting(true);
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnecting(false);
        ws.send(
          JSON.stringify({
            type: 'auth:join',
            profile: profileRef.current,
            roomId: activeRoomIdRef.current,
          })
        );
        if (targetScreen) setScreen(targetScreen);
      };

      ws.onmessage = (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(event.data as string) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = data.type;

        if (type === 'init:state') {
          const serverUser = data.user as UserProfile;
          setMyProfile(serverUser);
          setActiveRoomId((data.roomId as string) || 'main-room');
          if (Array.isArray(data.rooms)) setRooms(data.rooms as ChatRoom[]);
          if (Array.isArray(data.ranks)) setRanks(data.ranks as RankConfig[]);
          if (Array.isArray(data.users)) setUsers(data.users as UserProfile[]);
          if (Array.isArray(data.messages)) setMessages(data.messages as ChatMessage[]);
          if (Array.isArray(data.privateMessages)) {
            setPrivateMessages(data.privateMessages as PrivateMessage[]);
          }
          if (data.botSettings) {
            setBotSettings(data.botSettings as BotSettings);
          }
          setActiveContest((data.activeContest as ActiveContest) || null);
          if (Array.isArray(data.contestWinners)) {
            setContestWinners(data.contestWinners as ContestWinnerEntry[]);
          }
          setBannedBanner('');
          return;
        }

        if (type === 'user:updated') {
          const updated = data.user as UserProfile;
          setUsers((prev) => {
            const exists = prev.some((u) => u.id === updated.id);
            if (exists) return prev.map((u) => (u.id === updated.id ? updated : u));
            return [...prev, updated];
          });
          if (updated.id === profileRef.current.id) {
            setMyProfile(updated);
          }
          return;
        }

        if (type === 'user:removed') {
          const removedId = data.userId as string;
          setUsers((prev) => prev.filter((u) => u.id !== removedId));
          return;
        }

        if (type === 'user:kicked') {
          shouldReconnectRef.current = false;
          const reason = (data.reason as string) || 'تم طردك من غرفة الدردشة';
          setScreen('setup');
          showToast(reason);
          return;
        }

        if (type === 'user:banned') {
          shouldReconnectRef.current = false;
          const reason = (data.reason as string) || 'تم حظرك من دخول غرفة الدردشة';
          setBannedBanner(reason);
          setScreen('setup');
          return;
        }

        if (type === 'chat:message') {
          const incoming = data.message as ChatMessage;
          if (incoming.roomId !== activeRoomIdRef.current) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (
            incoming.senderId !== profileRef.current.id &&
            profileRef.current.notificationSetting === 'sound_and_icon' &&
            !audioMutedRef.current
          ) {
            playNotificationChime();
          }
          return;
        }

        if (type === 'chat:reaction') {
          const msgId = data.messageId as string;
          const reactions = data.reactions as Record<string, string[]>;
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, reactions } : m))
          );
          return;
        }

        if (type === 'chat:deleted') {
          const msgId = data.messageId as string;
          setMessages((prev) => prev.filter((m) => m.id !== msgId));
          return;
        }

        if (type === 'chat:cleared') {
          if (data.roomId === activeRoomIdRef.current) {
            setMessages([]);
          }
          return;
        }

        if (type === 'private:message') {
          const rawPm = data.message as PrivateMessage;
          const isActivePartner = privateTargetIdRef.current === rawPm.fromId;
          const pm = isActivePartner ? { ...rawPm, read: true } : rawPm;
          setPrivateMessages((prev) => {
            if (prev.some((x) => x.id === pm.id)) return prev;
            return [...prev, pm];
          });
          if (
            pm.fromId !== profileRef.current.id &&
            profileRef.current.notificationSetting === 'sound_and_icon' &&
            !audioMutedRef.current
          ) {
            playNotificationChime();
          }
          return;
        }

        if (type === 'private:reaction') {
          const msgId = data.messageId as string;
          const reactions = data.reactions as Record<string, string[]>;
          setPrivateMessages((prev) =>
            prev.map((pm) => (pm.id === msgId ? { ...pm, reactions } : pm))
          );
          return;
        }

        if (type === 'private:deleted') {
          const msgId = data.messageId as string;
          setPrivateMessages((prev) => prev.filter((pm) => pm.id !== msgId));
          return;
        }

        if (type === 'room:updated') {
          const updatedRoom = data.room as ChatRoom;
          setRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)));
          return;
        }

        if (type === 'rooms:updated') {
          setRooms(data.rooms as ChatRoom[]);
          return;
        }

        if (type === 'room:switched') {
          setActiveRoomId(data.roomId as string);
          setMessages((data.messages as ChatMessage[]) || []);
          setActiveContest((data.activeContest as ActiveContest) || null);
          if (Array.isArray(data.contestWinners)) {
            setContestWinners(data.contestWinners as ContestWinnerEntry[]);
          }
          setRoomPasswordPrompt(null);
          return;
        }

        if (type === 'contest:updated') {
          if ((data.roomId as string) === activeRoomIdRef.current) {
            setActiveContest((data.contest as ActiveContest) || null);
          }
          if (Array.isArray(data.contestWinners)) {
            setContestWinners(data.contestWinners as ContestWinnerEntry[]);
          }
          const winner = data.winner as
            | { name?: string; prizeCoins?: number; starsGained?: number }
            | undefined;
          if (winner?.name && typeof winner.prizeCoins === 'number') {
            showToast(
              winner.starsGained
                ? `🏆 مبروك لـ ${winner.name}! +${winner.prizeCoins} كوينز و +${winner.starsGained} ⭐ تقييم!`
                : `🏆 مبروك لـ ${winner.name} الفوز بـ ${winner.prizeCoins} كوينز!`
            );
          }
          return;
        }

        if (type === 'rewards:wheel_result') {
          setWheelResult({
            segmentIndex: Number(data.segmentIndex) || 0,
            coinsWon: Number(data.coinsWon) || 0,
            label: String(data.label || ''),
            newBalance: Number(data.newBalance) || 0,
            nextSpinAt: Number(data.nextSpinAt) || 0,
            timestamp: Date.now(),
          });
          return;
        }

        if (type === 'rewards:bought') {
          showToast('تم شراء وتفعيل العنصر بنجاح ✨');
          return;
        }

        if (type === 'room:password_required') {
          setRoomPasswordPrompt({
            roomId: data.roomId as string,
            error: data.error as string | undefined,
          });
          return;
        }

        if (type === 'ranks:updated') {
          setRanks(data.ranks as RankConfig[]);
          return;
        }

        if (type === 'bots:updated') {
          if (data.botSettings) {
            setBotSettings(data.botSettings as BotSettings);
          }
          return;
        }

        if (type === 'admin:log') {
          const log = data.log as AdminLogEntry;
          setAdminLogs((prev) => [log, ...prev.filter((l) => l.id !== log.id)].slice(0, 150));
          return;
        }

        if (type === 'error') {
          showToast((data.message as string) || 'حدث خطأ');
        }
      };

      ws.onclose = () => {
        setIsConnecting(false);
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (shouldReconnectRef.current && screenRef.current === 'chat') {
          reconnectTimerRef.current = window.setTimeout(() => {
            if (shouldReconnectRef.current && !wsRef.current) {
              connectWebSocket(profileRef.current);
            }
          }, 2000);
        }
      };
    },
    [sendWs, showToast]
  );

  // Auto-enter room with fixed profile if already registered; fetch room messages immediately so chat stays visible
  useEffect(() => {
    const draft = profileRef.current;
    if (isRegisteredInStorage(draft)) {
      fetch(`/api/room/${encodeURIComponent(activeRoomIdRef.current)}/messages`)
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              messages?: ChatMessage[];
              ranks?: RankConfig[];
              users?: UserProfile[];
              botSettings?: BotSettings;
              contestWinners?: ContestWinnerEntry[];
            } | null
          ) => {
            if (data?.messages && data.messages.length > 0) {
              setMessages((prev) => (prev.length === 0 ? data.messages! : prev));
            }
            if (data?.ranks) setRanks(data.ranks);
            if (data?.users) setUsers((prev) => (prev.length === 0 ? data.users! : prev));
            if (data?.botSettings) setBotSettings(data.botSettings);
            if (Array.isArray(data?.contestWinners)) setContestWinners(data.contestWinners);
          }
        )
        .catch(() => {
          // Ignore network pre-fetch error; WebSocket will sync
        });
      connectWebSocket(draft, 'chat');
    } else if (draft.name.trim()) {
      fetch(`/api/profile/${encodeURIComponent(draft.id)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { user?: UserProfile; ranks?: RankConfig[]; rooms?: ChatRoom[] } | null) => {
          if (data?.user) {
            setMyProfile(data.user);
            if (data.ranks) setRanks(data.ranks);
            if (data.rooms) setRooms(data.rooms);
          }
        })
        .catch(() => {
          // Ignore offline check
        });
    }

    const handleResume = () => {
      if (
        document.visibilityState === 'visible' &&
        shouldReconnectRef.current &&
        screenRef.current === 'chat' &&
        (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED)
      ) {
        connectWebSocket(profileRef.current);
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleResume);

    return () => {
      shouldReconnectRef.current = false;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleResume);
      wsRef.current?.close();
    };
  }, [connectWebSocket]);

  const handleProfileDraftChange = (patch: Partial<UserProfile>) => {
    setMyProfile((prev) => ({ ...prev, ...patch }));
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      sendWs({ type: 'profile:update', profile: patch });
    }
  };

  const handleSaveAndEnterChat = () => {
    setBannedBanner('');
    try {
      localStorage.setItem(REGISTERED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    connectWebSocket(myProfile, 'chat');
  };

  const handleOpenProfileView = (targetUser: UserProfile, fromScreen: ActiveScreen) => {
    setReturnScreen(fromScreen);
    setViewedUserId(targetUser.id);
    // Ensure WS is connected so stars/media/comments work even before entering chat
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      connectWebSocket({
        ...myProfile,
        name: myProfile.name.trim() || 'زائر',
      });
    }
    setScreen('profile-view');
  };

  const handleUnsubscribe = async () => {
    try {
      await fetch('/api/profile/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myProfile.id }),
      });
    } catch {
      // Ignore network errors
    }
    shouldReconnectRef.current = false;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    wsRef.current?.close();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(REGISTERED_KEY);
      localStorage.removeItem(LAST_ROOM_KEY);
    } catch {
      // Ignore storage errors
    }
    setMyProfile(createDefaultProfile());
    setScreen('setup');
    showToast('تم إلغاء الاشتراك ومسح الملف الشخصي');
  };

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0] || FALLBACK_ROOM;
  const viewedUser =
    viewedUserId === myProfile.id
      ? myProfile
      : users.find((u) => u.id === viewedUserId) || myProfile;

  if (bannedBanner) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-[#161616] border border-red-800 rounded-2xl p-6 space-y-4">
          <h1 className="text-xl font-bold text-red-400">حسابك محظور</h1>
          <p className="text-sm text-neutral-300">{bannedBanner}</p>
          <button
            type="button"
            onClick={() => setBannedBanner('')}
            className="w-full py-2.5 rounded-xl bg-white text-black font-semibold text-sm cursor-pointer"
          >
            العودة
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {screen === 'setup' && (
        <>
          {toastMessage && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-red-950 border border-red-700 text-red-100 text-xs font-semibold shadow-lg">
              {toastMessage}
            </div>
          )}
          <ProfileSetupScreen
            profile={myProfile}
            ranks={ranks}
            onChange={handleProfileDraftChange}
            onSaveAndEnterChat={handleSaveAndEnterChat}
            onOpenProfileView={() => handleOpenProfileView(myProfile, 'setup')}
            onUnsubscribe={handleUnsubscribe}
            isSaving={isConnecting}
          />
        </>
      )}

      {screen === 'profile-view' && (
        <ProfileViewerScreen
          viewedUser={viewedUser}
          currentUser={myProfile}
          ranks={ranks}
          isOwnProfile={viewedUser.id === myProfile.id}
          canStartPrivateChat={activeRoom.allowPrivateChat}
          onBack={() => setScreen(returnScreen)}
          onEditOwnProfile={() => setScreen('setup')}
          onOpenPrivateChat={(u) => {
            setPrivateTargetUser(u.id === myProfile.id ? null : u);
            setPrivateChatOpen(true);
          }}
          onAddMedia={(mediaType, url) =>
            sendWs({ type: 'profile:add_media', mediaType, url })
          }
          onDeleteMedia={(mediaType, mediaId) =>
            sendWs({ type: 'profile:delete_media', mediaType, mediaId })
          }
          onToggleStar={(targetUserId) => sendWs({ type: 'profile:star', targetUserId })}
          onAddComment={(targetUserId, text) =>
            sendWs({ type: 'profile:comment', targetUserId, text })
          }
          onDeleteComment={(targetUserId, commentId) =>
            sendWs({ type: 'profile:delete_comment', targetUserId, commentId })
          }
          onOpenModerationForUser={(u) => {
            setAdminInitialTab('users');
            setAdminTargetUserId(u.id);
            setAdminModalOpen(true);
          }}
        />
      )}

      {screen === 'chat' && (
        <ChatRoomScreen
          currentUser={myProfile}
          users={users}
          ranks={ranks}
          rooms={rooms}
          activeRoom={activeRoom}
          messages={messages}
          privateMessages={privateMessages}
          privateTargetUser={privateTargetUser}
          onSelectPrivateTarget={(u) => {
            setPrivateTargetUser(u);
            if (u) {
              setPrivateMessages((prev) =>
                prev.map((pm) =>
                  pm.fromId === u.id && pm.toId === myProfile.id ? { ...pm, read: true } : pm
                )
              );
            } else {
              setPrivateMessages((prev) =>
                prev.map((pm) => (pm.toId === myProfile.id ? { ...pm, read: true } : pm))
              );
            }
          }}
          isRoomAudioMuted={isRoomAudioMuted}
          onToggleRoomAudio={() => setIsRoomAudioMuted((v) => !v)}
          onSendMessage={(payload) => sendWs({ type: 'chat:send', ...payload })}
          onReactMessage={(messageId, emoji) =>
            sendWs({ type: 'chat:react', messageId, emoji })
          }
          onDeleteMessage={(messageId) => sendWs({ type: 'chat:delete', messageId })}
          onSendPrivateMessage={(toId, payload) =>
            sendWs({ type: 'private:send', toId, ...payload })
          }
          onReactPrivateMessage={(messageId, emoji) =>
            sendWs({ type: 'private:react', messageId, emoji })
          }
          onDeletePrivateMessage={(messageId) =>
            sendWs({ type: 'private:delete', messageId })
          }
          onSwitchRoom={(roomId, password) =>
            sendWs({ type: 'chat:switch_room', roomId, password })
          }
          onUpdateCustomColor={(color) =>
            handleProfileDraftChange({ customBubbleColor: color })
          }
          onProfileChange={handleProfileDraftChange}
          onAddMedia={(mediaType, url) =>
            sendWs({ type: 'profile:add_media', mediaType, url })
          }
          onDeleteMedia={(mediaType, mediaId) =>
            sendWs({ type: 'profile:delete_media', mediaType, mediaId })
          }
          onToggleStar={(targetUserId) => sendWs({ type: 'profile:star', targetUserId })}
          onAddComment={(targetUserId, text) =>
            sendWs({ type: 'profile:comment', targetUserId, text })
          }
          onDeleteComment={(targetUserId, commentId) =>
            sendWs({ type: 'profile:delete_comment', targetUserId, commentId })
          }
          onUnsubscribe={handleUnsubscribe}
          onOpenAdminPanel={(tab = 'users', targetId) => {
            setAdminInitialTab(tab);
            setAdminTargetUserId(targetId || null);
            setAdminModalOpen(true);
          }}
          activeContest={activeContest}
          onOpenRewardsModal={(tab = 'wheel') => {
            setRewardsInitialTab(tab);
            setRewardsModalOpen(true);
          }}
          onBuyItem={(itemKey) => sendWs({ type: 'rewards:buy_item', itemKey })}
          roomPasswordPrompt={roomPasswordPrompt}
          onDismissRoomPasswordPrompt={() => setRoomPasswordPrompt(null)}
          toastMessage={toastMessage}
        />
      )}

      <PrivateChatModal
        isOpen={privateChatOpen}
        onClose={() => setPrivateChatOpen(false)}
        currentUser={myProfile}
        targetUser={privateTargetUser}
        allUsers={users}
        ranks={ranks}
        activeRoom={activeRoom}
        privateMessages={privateMessages}
        isRoomAudioMuted={isRoomAudioMuted}
        onToggleRoomAudio={() => setIsRoomAudioMuted((v) => !v)}
        onUpdateCustomColor={(color) =>
          handleProfileDraftChange({ customBubbleColor: color })
        }
        onProfileChange={handleProfileDraftChange}
        onBuyItem={(itemKey) => sendWs({ type: 'rewards:buy_item', itemKey })}
        onOpenRewardsModal={() => {
          setRewardsInitialTab('store');
          setRewardsModalOpen(true);
        }}
        onSelectConversation={(u) => {
          setPrivateTargetUser(u);
          if (u) {
            setPrivateMessages((prev) =>
              prev.map((pm) =>
                pm.fromId === u.id && pm.toId === myProfile.id ? { ...pm, read: true } : pm
              )
            );
          }
        }}
        onSendPrivateMessage={(toId, payload) =>
          sendWs({ type: 'private:send', toId, ...payload })
        }
        onReactPrivateMessage={(messageId, emoji) =>
          sendWs({ type: 'private:react', messageId, emoji })
        }
        onDeletePrivateMessage={(messageId) =>
          sendWs({ type: 'private:delete', messageId })
        }
        onViewProfile={(u) => {
          setPrivateChatOpen(false);
          handleOpenProfileView(u, screen);
        }}
      />

      <RewardsLuckModal
        isOpen={rewardsModalOpen}
        onClose={() => setRewardsModalOpen(false)}
        initialTab={rewardsInitialTab}
        currentUser={myProfile}
        users={users}
        ranks={ranks}
        activeContest={activeContest}
        contestWinners={contestWinners}
        wheelResult={wheelResult}
        onSpinWheel={() => sendWs({ type: 'rewards:spin_wheel' })}
        onBuyItem={(itemKey) => sendWs({ type: 'rewards:buy_item', itemKey })}
        onAnswerContest={(answer) => sendWs({ type: 'rewards:answer_contest', answer })}
        onOpenAdminContests={() => {
          setAdminInitialTab('contests');
          setAdminTargetUserId(null);
          setAdminModalOpen(true);
        }}
      />

      <AdminPanelModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        adminToken={adminToken}
        onAdminLoginSuccess={(token, fullRooms, latestRanks, logs, latestBots) => {
          setAdminToken(token);
          setRooms(fullRooms);
          setRanks(latestRanks);
          setAdminLogs(logs);
          if (latestBots) setBotSettings(latestBots);
        }}
        currentUser={myProfile}
        users={users}
        ranks={ranks}
        rooms={rooms}
        activeRoom={activeRoom}
        activeContest={activeContest}
        adminLogs={adminLogs}
        botSettings={botSettings}
        onBotsUpdated={(nextBots, botUsers) => {
          setBotSettings(nextBots);
          if (botUsers) {
            setUsers((prev) => {
              const map = new Map(prev.map((u) => [u.id, u]));
              botUsers.forEach((bu) => map.set(bu.id, bu));
              return Array.from(map.values());
            });
          }
        }}
        initialTab={adminInitialTab}
        initialTargetUserId={adminTargetUserId}
        onRefreshState={(patch) => {
          if (patch.rooms) setRooms(patch.rooms);
          if (patch.ranks) setRanks(patch.ranks);
          if (patch.user) {
            const u = patch.user;
            setUsers((prev) => prev.map((x) => (x.id === u.id ? u : x)));
            if (u.id === myProfile.id) setMyProfile(u);
          }
          if ('activeContest' in patch) {
            setActiveContest(patch.activeContest ?? null);
          }
          if (patch.clearRoomId && patch.clearRoomId === activeRoomId) {
            setMessages([]);
          }
        }}
        onSwitchRoom={(roomId) => sendWs({ type: 'chat:switch_room', roomId })}
        onOpenRewardsModal={(tab = 'wheel') => {
          setRewardsInitialTab(tab);
          setRewardsModalOpen(true);
        }}
      />
    </>
  );
}
