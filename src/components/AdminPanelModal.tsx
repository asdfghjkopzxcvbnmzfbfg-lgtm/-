import React, { useState } from 'react';
import {
  Ban,
  Bot,
  Check,
  Coins,
  Crown,
  Download,
  FileArchive,
  Gift,
  KeyRound,
  Lock,
  MessageSquareOff,
  Palette,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Trophy,
  Unlock,
  User,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CONTEST_QUESTION_BANK, INITIAL_USER_COINS } from '../constants/rewardsCatalog';
import {
  BUBBLE_COLOR_PRESETS,
  type ActiveContest,
  type AdminLogEntry,
  type BotSettings,
  type ChatRoom,
  type RankConfig,
  type RankId,
  type UserProfile,
} from '../types';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string | null;
  onAdminLoginSuccess: (
    token: string,
    fullRooms: ChatRoom[],
    ranks: RankConfig[],
    logs: AdminLogEntry[],
    botSettings?: BotSettings
  ) => void;
  currentUser: UserProfile;
  users: UserProfile[];
  ranks: RankConfig[];
  rooms: ChatRoom[];
  activeRoom: ChatRoom;
  activeContest?: ActiveContest | null;
  adminLogs: AdminLogEntry[];
  botSettings: BotSettings;
  onBotsUpdated: (next: BotSettings, botUsers?: UserProfile[]) => void;
  initialTab?: 'users' | 'ranks' | 'room' | 'rooms' | 'bots' | 'contests' | 'logs';
  initialTargetUserId?: string | null;
  onRefreshState: (data: {
    rooms?: ChatRoom[];
    ranks?: RankConfig[];
    user?: UserProfile;
    clearRoomId?: string;
    activeContest?: ActiveContest | null;
  }) => void;
  onSwitchRoom: (roomId: string) => void;
  onOpenRewardsModal?: (tab?: 'wheel' | 'contests' | 'store') => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  adminToken,
  onAdminLoginSuccess,
  currentUser,
  users,
  ranks,
  rooms,
  activeRoom,
  activeContest = null,
  adminLogs,
  botSettings,
  onBotsUpdated,
  initialTab = 'users',
  initialTargetUserId = null,
  onRefreshState,
  onSwitchRoom,
  onOpenRewardsModal,
}) => {
  const [passcodeInput, setPasscodeInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<'users' | 'ranks' | 'room' | 'rooms' | 'bots' | 'contests' | 'logs'>(initialTab);
  const [userSearch, setUserSearch] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Room, Contests & Bots form state
  const [roomDraft, setRoomDraft] = useState<ChatRoom>(activeRoom);
  const [botsDraft, setBotsDraft] = useState<BotSettings>(botSettings);
  const [savingBots, setSavingBots] = useState(false);
  const [downloadingType, setDownloadingType] = useState<'zip' | 'backup' | null>(null);
  const [newBannedWord, setNewBannedWord] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newAdminPasscode, setNewAdminPasscode] = useState('');
  const [contestQuestion, setContestQuestion] = useState('');
  const [contestAnswer, setContestAnswer] = useState('');
  const [contestPrize, setContestPrize] = useState(120);
  const [rafflePrize, setRafflePrize] = useState(150);

  // Keep roomDraft updated when activeRoom changes
  React.useEffect(() => {
    setRoomDraft(activeRoom);
  }, [activeRoom]);

  React.useEffect(() => {
    setBotsDraft(botSettings);
  }, [botSettings]);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    if (initialTargetUserId) {
      const target = users.find((u) => u.id === initialTargetUserId);
      if (target) setUserSearch(target.name);
    } else {
      setUserSearch('');
    }
  }, [initialTargetUserId, isOpen, users]);

  if (!isOpen) return null;

  const currentRank = ranks.find((r) => r.id === currentUser.rankId) || ranks[0];
  const hasRankModPower =
    currentRank.permissions.canKick ||
    currentRank.permissions.canMute ||
    currentRank.permissions.canBan ||
    currentRank.permissions.canManageRooms ||
    currentRank.permissions.canManageRanks;

  const isUnlocked = Boolean(adminToken) || hasRankModPower;

  const authHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    return headers;
  };

  const showNotice = (msg: string) => {
    setActionError('');
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 3000);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as {
        token?: string;
        rooms?: ChatRoom[];
        ranks?: RankConfig[];
        adminLogs?: AdminLogEntry[];
        botSettings?: BotSettings;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'كلمة المرور غير صحيحة');
        return;
      }
      setPasscodeInput('');
      onAdminLoginSuccess(
        data.token,
        data.rooms || rooms,
        data.ranks || ranks,
        data.adminLogs || [],
        data.botSettings
      );
    } catch {
      setLoginError('تعذر الاتصال بالخادم');
    } finally {
      setLoggingIn(false);
    }
  };

  const postAdmin = async (url: string, body: Record<string, unknown>) => {
    setActionError('');
    const res = await fetch(url, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...body, actorUserId: currentUser.id }),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error((data.error as string) || 'فشلت العملية');
    }
    return data;
  };

  const handleKick = async (user: UserProfile) => {
    try {
      await postAdmin('/api/admin/kick', {
        targetUserId: user.id,
        reason: 'طرد إداري من الروم',
      });
      showNotice(`تم طرد ${user.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر الطرد');
    }
  };

  const handleMuteToggle = async (user: UserProfile) => {
    try {
      const data = await postAdmin('/api/admin/mute', {
        targetUserId: user.id,
        isMuted: !user.isMuted,
        reason: !user.isMuted ? 'كتم إداري' : '',
      });
      if (data.user) onRefreshState({ user: data.user as UserProfile });
      showNotice(!user.isMuted ? `تم كتم ${user.name}` : `تم فك الكتم عن ${user.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر الكتم');
    }
  };

  const handleBanToggle = async (user: UserProfile) => {
    try {
      const data = await postAdmin('/api/admin/ban', {
        targetUserId: user.id,
        isBanned: !user.isBanned,
        reason: !user.isBanned ? 'حظر من الإدارة' : '',
      });
      if (data.user) onRefreshState({ user: data.user as UserProfile });
      showNotice(!user.isBanned ? `تم حظر ${user.name}` : `تم فك الحظر عن ${user.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر الحظر');
    }
  };

  const handleSetRank = async (user: UserProfile, rankId: RankId) => {
    try {
      const data = await postAdmin('/api/admin/set-rank', {
        targetUserId: user.id,
        rankId,
      });
      if (data.user) onRefreshState({ user: data.user as UserProfile });
      showNotice(`تم تحديث رتبة ${user.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تغيير الرتبة');
    }
  };

  const handleSetUserBubbleColor = async (user: UserProfile, color: string) => {
    try {
      const data = await postAdmin('/api/admin/set-rank', {
        targetUserId: user.id,
        customBubbleColor: color,
      });
      if (data.user) onRefreshState({ user: data.user as UserProfile });
      showNotice(`تم تحديث لون دردشة ${user.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تغيير اللون');
    }
  };

  const handleAdjustCoins = async (user: UserProfile, delta: number) => {
    try {
      const data = await postAdmin('/api/admin/coins', {
        targetUserId: user.id,
        delta,
      });
      if (data.user) onRefreshState({ user: data.user as UserProfile });
      showNotice(
        delta > 0
          ? `تم منح ${delta} كوينز لـ ${user.name}`
          : `تم خصم ${Math.abs(delta)} كوينز من ${user.name}`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تعديل الكوينز');
    }
  };

  const handleStartContest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contestQuestion.trim() || !contestAnswer.trim()) return;
    try {
      const data = await postAdmin('/api/admin/contest/start', {
        roomId: activeRoom.id,
        question: contestQuestion.trim(),
        answer: contestAnswer.trim(),
        prizeCoins: contestPrize,
      });
      if (data.contest) {
        onRefreshState({ activeContest: data.contest as ActiveContest });
      }
      setContestQuestion('');
      setContestAnswer('');
      showNotice('تم إطلاق المسابقة في الروم بنجاح!');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إطلاق المسابقة');
    }
  };

  const handleRunRaffle = async () => {
    try {
      const data = await postAdmin('/api/admin/contest/raffle', {
        roomId: activeRoom.id,
        prizeCoins: rafflePrize,
      });
      showNotice(`🎁 فاز ${String(data.winnerName || '')} بالسحب العشوائي (+${rafflePrize} كوينز)`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إجراء السحب العشوائي');
    }
  };

  const handleStopContest = async () => {
    try {
      await postAdmin('/api/admin/contest/stop', { roomId: activeRoom.id });
      onRefreshState({ activeContest: null });
      showNotice('تم إنهاء المسابقة الحالية');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إنهاء المسابقة');
    }
  };

  const handleUpdateRank = async (updatedRank: RankConfig) => {
    try {
      const data = await postAdmin('/api/admin/update-rank', { rank: updatedRank });
      if (data.ranks) onRefreshState({ ranks: data.ranks as RankConfig[] });
      showNotice(`تم حفظ إعدادات رتبة ${updatedRank.name}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر حفظ الرتبة');
    }
  };

  const handleSaveRoom = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const data = await postAdmin('/api/admin/update-room', { room: roomDraft });
      if (data.room) {
        const updatedRoom = data.room as ChatRoom;
        onRefreshState({
          rooms: rooms.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)),
        });
      }
      showNotice('تم حفظ جميع إعدادات الروم بنجاح');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر حفظ إعدادات الروم');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    try {
      const data = await postAdmin('/api/admin/create-room', {
        name: newRoomName.trim(),
        topic: newRoomTopic.trim(),
      });
      if (data.room) {
        onRefreshState({ rooms: [...rooms, data.room as ChatRoom] });
      }
      setNewRoomName('');
      setNewRoomTopic('');
      showNotice('تم إنشاء الغرفة الجديدة');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إنشاء الغرفة');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await postAdmin('/api/admin/delete-room', { roomId });
      onRefreshState({ rooms: rooms.filter((r) => r.id !== roomId) });
      showNotice('تم حذف الغرفة');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر حذف الغرفة');
    }
  };

  const handleClearRoom = async () => {
    try {
      await postAdmin('/api/admin/clear-room', { roomId: activeRoom.id });
      onRefreshState({ clearRoomId: activeRoom.id });
      showNotice('تم مسح جميع رسائل الروم');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر مسح الرسائل');
    }
  };

  const handleChangeAdminPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminPasscode.trim()) return;
    try {
      await postAdmin('/api/admin/change-passcode', { newPasscode: newAdminPasscode });
      setNewAdminPasscode('');
      showNotice('تم تحديث كلمة مرور الإدارة');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور');
    }
  };

  const handleSaveBots = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBots(true);
    try {
      const data = await postAdmin('/api/admin/bots', { botSettings: botsDraft });
      if (data.botSettings) {
        onBotsUpdated(
          data.botSettings as BotSettings,
          Array.isArray(data.users) ? (data.users as UserProfile[]) : undefined
        );
      }
      showNotice('تم حفظ إعدادات البوتات وتفعيلها بنجاح');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر حفظ إعدادات البوتات');
    } finally {
      setSavingBots(false);
    }
  };

  const handleAskQuizBotNow = async () => {
    try {
      const data = await postAdmin('/api/admin/quiz-bot/ask', { roomId: activeRoom.id });
      if (data.contest) {
        onRefreshState({ activeContest: data.contest as ActiveContest });
      }
      showNotice('تم إرسال سؤال فوري من بوت الأسئلة إلى الروم!');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إرسال السؤال من البوت');
    }
  };

  const handleDownloadExport = async (kind: 'zip' | 'backup') => {
    setActionError('');
    setDownloadingType(kind);
    try {
      const endpoint =
        kind === 'zip' ? '/api/admin/download-project' : '/api/admin/download-backup';
      const filename =
        kind === 'zip' ? 'pharaoh-queens-chat-full.zip' : 'pharaoh-queens-chat-backup.json';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ actorUserId: currentUser.id }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'تعذر تنزيل الملف');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showNotice(
        kind === 'zip'
          ? 'تم بدء تنزيل ملف الشات الكامل (pharaoh-queens-chat-full.zip)'
          : 'تم بدء تنزيل النسخة الاحتياطية للبيانات (.json)'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تنزيل الملف');
    } finally {
      setDownloadingType(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.status.toLowerCase().includes(q);
  });

  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    const ra = ranks.find((r) => r.id === a.rankId)?.order || 1;
    const rb = ranks.find((r) => r.id === b.rankId)?.order || 1;
    return rb - ra;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#121212] border border-neutral-800 rounded-2xl flex flex-col overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between gap-4 shrink-0 bg-[#0a0a0a]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">لوحة الإدارة والتحكم الكامل</h2>
          </div>
          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                onClick={() => handleDownloadExport('zip')}
                disabled={downloadingType !== null}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {downloadingType === 'zip' ? 'جاري التجهيز...' : 'تنزيل الشات كامل'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Passcode Gate if not unlocked */}
        {!isUnlocked ? (
          <div className="p-6 sm:p-10 flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-neutral-900 border border-neutral-700 flex items-center justify-center mb-4">
              <KeyRound className="w-8 h-8 text-amber-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">دخول قسم الإدارة</h3>
            <p className="text-sm text-neutral-400 mb-6 text-center">
              أدخل رمز الإدارة السري للتحكم في الروم والرتب والحظر والطرد والكتم
            </p>
            <form onSubmit={handleLogin} className="w-full max-w-xs space-y-4">
              <input
                type="password"
                inputMode="numeric"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="كلمة المرور"
                autoFocus
                className="w-full bg-black border border-neutral-700 focus:border-white rounded-xl px-4 py-3 text-center text-xl tracking-[0.3em] text-white focus:outline-none"
              />
              {loginError && (
                <p className="text-red-400 text-sm text-center">{loginError}</p>
              )}
              <button
                type="submit"
                disabled={loggingIn || !passcodeInput.trim()}
                className="w-full h-12 rounded-xl bg-white hover:bg-neutral-200 text-black font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {loggingIn ? 'جاري التحقق...' : 'دخول الإدارة'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center gap-1.5 overflow-x-auto bg-[#0d0d0d] shrink-0">
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'users'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>الأعضاء والرقابة</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('ranks')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'ranks'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <Crown className="w-4 h-4" />
                <span>الرتب والتفعيل (13)</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('room')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'room'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>إعدادات الروم</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('rooms')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'rooms'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <Palette className="w-4 h-4" />
                <span>إدارة الغرف</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('bots')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'bots'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <Bot className="w-4 h-4" />
                <span>البوتات الذكية</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('contests')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'contests'
                    ? 'bg-amber-400 text-black'
                    : 'text-amber-300 hover:bg-neutral-800'
                }`}
              >
                <Trophy className="w-4 h-4" />
                <span>المسابقات والحظ</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('logs')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                  tab === 'logs'
                    ? 'bg-white text-black'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>التنزيل والسجل</span>
              </button>
            </div>

            {/* Feedback Banner */}
            {(statusNotice || actionError) && (
              <div
                className={`px-4 py-2 text-xs font-semibold text-center shrink-0 ${
                  actionError ? 'bg-red-950 text-red-200' : 'bg-emerald-950 text-emerald-200'
                }`}
              >
                {actionError || statusNotice}
              </div>
            )}

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* TAB 1: USERS & MODERATION */}
              {tab === 'users' && (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="ابحث عن عضو بالاسم..."
                      className="w-full bg-black border border-neutral-800 focus:border-neutral-500 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:outline-none"
                    />
                  </div>

                  {sortedUsers.length === 0 ? (
                    <div className="text-center py-8 text-neutral-500 text-sm">
                      لا يوجد أعضاء مطابقون للبحث
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {sortedUsers.map((u) => {
                        const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                        return (
                          <div
                            key={u.id}
                            className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-3.5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-12 h-12 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                                  {u.avatarUrl ? (
                                    <img
                                      src={u.avatarUrl}
                                      alt={u.name}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <User className="w-6 h-6" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-white text-sm truncate">
                                      {u.name}
                                    </span>
                                    <span
                                      className="text-xs font-semibold"
                                      style={{ color: uRank.badgeColor }}
                                    >
                                      {uRank.name}
                                    </span>
                                    <span className="text-[11px] text-neutral-400">
                                      {u.isOnline ? 'متصل' : 'غير متصل'}
                                    </span>
                                    {u.isBot && (
                                      <span className="text-[11px] text-sky-400 font-semibold">
                                        · بوت ذكي
                                      </span>
                                    )}
                                    {u.isMuted && (
                                      <span className="text-[11px] text-amber-400 font-semibold">
                                        · مكتوم
                                      </span>
                                    )}
                                    {u.isBanned && (
                                      <span className="text-[11px] text-red-400 font-semibold">
                                        · محظور
                                      </span>
                                    )}
                                  </div>
                                  {u.status && (
                                    <p className="text-xs text-neutral-400 truncate mt-0.5">
                                      {u.status}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Moderation Action Buttons */}
                              {u.isBot ? (
                                <button
                                  type="button"
                                  onClick={() => setTab('bots')}
                                  className="px-3 py-1.5 rounded-lg bg-sky-900/50 hover:bg-sky-800/70 text-sky-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Bot className="w-3.5 h-3.5" />
                                  <span>إدارة البوت</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => handleMuteToggle(u)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                      u.isMuted
                                        ? 'bg-emerald-900/60 text-emerald-200 hover:bg-emerald-800/70'
                                        : 'bg-amber-900/50 text-amber-200 hover:bg-amber-800/60'
                                    }`}
                                  >
                                    {u.isMuted ? (
                                      <>
                                        <Volume2 className="w-3.5 h-3.5" />
                                        <span>فك الكتم</span>
                                      </>
                                    ) : (
                                      <>
                                        <VolumeX className="w-3.5 h-3.5" />
                                        <span>كتم</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleKick(u)}
                                    className="px-3 py-1.5 rounded-lg bg-orange-900/50 hover:bg-orange-800/70 text-orange-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>طرد</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleBanToggle(u)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                      u.isBanned
                                        ? 'bg-emerald-900/60 text-emerald-200 hover:bg-emerald-800/70'
                                        : 'bg-red-900/60 text-red-200 hover:bg-red-800/70'
                                    }`}
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>{u.isBanned ? 'فك الحظر' : 'حظر'}</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Rank selector + Bubble color override */}
                            <div className="pt-2 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <label className="text-xs text-neutral-400">الرتبة:</label>
                                <select
                                  value={u.rankId}
                                  onChange={(e) => handleSetRank(u, e.target.value as RankId)}
                                  className="bg-black border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-white"
                                >
                                  {ranks
                                    .filter((r) => r.enabled || r.id === u.rankId)
                                    .map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.name}{!r.enabled ? ' (معطلة)' : ''}
                                      </option>
                                    ))}
                                </select>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs text-neutral-400 ml-1">لون المستطيل:</span>
                                {BUBBLE_COLOR_PRESETS.slice(0, 7).map((color) => (
                                  <button
                                    key={color}
                                    type="button"
                                    onClick={() => handleSetUserBubbleColor(u, color)}
                                    title={color}
                                    className={`w-5 h-5 rounded-sm border cursor-pointer ${
                                      u.customBubbleColor === color
                                        ? 'border-white scale-110'
                                        : 'border-neutral-600'
                                    }`}
                                    style={{ backgroundColor: color }}
                                  />
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleSetUserBubbleColor(u, '')}
                                  className="text-[11px] text-neutral-400 hover:text-white px-1.5 cursor-pointer"
                                >
                                  افتراضي
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-neutral-800/80 w-full">
                                <Coins className="w-3.5 h-3.5 text-amber-300" />
                                <span className="text-xs text-amber-200 font-bold tabular-nums ml-1">
                                  رصيد الكوينز: {u.coins ?? INITIAL_USER_COINS}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustCoins(u, 100)}
                                  className="px-2 py-0.5 rounded bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer"
                                >
                                  +100 🪙
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustCoins(u, 500)}
                                  className="px-2 py-0.5 rounded bg-amber-400/25 hover:bg-amber-400/40 border border-amber-400/50 text-amber-100 text-[11px] font-bold cursor-pointer"
                                >
                                  +500 🪙
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustCoins(u, -100)}
                                  className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] font-semibold cursor-pointer"
                                >
                                  -100
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: ALL 13 RANKS ACTIVATION & CUSTOMIZATION */}
              {tab === 'ranks' && (
                <div className="space-y-3">
                  <p className="text-xs text-neutral-400">
                    تفعيل الرتب وتخصيص ألوان مستطيل الدردشة والصلاحيات لكل رتبة:
                  </p>
                  {ranks.map((rank) => (
                    <div
                      key={rank.id}
                      className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-neutral-500 tabular-nums w-5">
                            {rank.order}.
                          </span>
                          <span
                            className="font-bold text-sm"
                            style={{ color: rank.badgeColor }}
                          >
                            {rank.name}
                          </span>
                          <span
                            className="px-2.5 py-0.5 rounded-md text-xs font-medium"
                            style={{
                              backgroundColor: rank.bubbleColor,
                              color: rank.textColor,
                            }}
                          >
                            معاينة المستطيل
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-xs text-neutral-300 cursor-pointer">
                            <span>لون المستطيل</span>
                            <input
                              type="color"
                              value={rank.bubbleColor}
                              onChange={(e) =>
                                handleUpdateRank({
                                  ...rank,
                                  bubbleColor: e.target.value,
                                  textColor:
                                    e.target.value.toLowerCase() === '#ffffff'
                                      ? '#000000'
                                      : '#ffffff',
                                })
                              }
                              className="w-7 h-7 rounded bg-transparent cursor-pointer border-0"
                            />
                          </label>

                          <label className="flex items-center gap-1.5 text-xs text-neutral-300 cursor-pointer">
                            <span>لون الرتبة</span>
                            <input
                              type="color"
                              value={rank.badgeColor}
                              onChange={(e) =>
                                handleUpdateRank({ ...rank, badgeColor: e.target.value })
                              }
                              className="w-7 h-7 rounded bg-transparent cursor-pointer border-0"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={rank.id === 'member'}
                            onClick={() =>
                              handleUpdateRank({ ...rank, enabled: !rank.enabled })
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                              rank.enabled
                                ? 'bg-emerald-900/60 text-emerald-200'
                                : 'bg-neutral-800 text-neutral-400'
                            }`}
                          >
                            {rank.enabled ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>مفعلة</span>
                              </>
                            ) : (
                              <span>معطلة</span>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Rank Permissions */}
                      <div className="pt-2 border-t border-neutral-800 flex flex-wrap gap-3 text-xs text-neutral-300">
                        {(
                          [
                            ['canKick', 'طرد'],
                            ['canMute', 'كتم'],
                            ['canBan', 'حظر'],
                            ['canDeleteMessages', 'حذف رسائل'],
                            ['canPinMessages', 'تثبيت رسائل'],
                            ['canManageRooms', 'إدارة الغرف'],
                            ['canManageRanks', 'إدارة الرتب'],
                          ] as const
                        ).map(([permKey, label]) => (
                          <label key={permKey} className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={rank.permissions[permKey]}
                              onChange={(e) =>
                                handleUpdateRank({
                                  ...rank,
                                  permissions: {
                                    ...rank.permissions,
                                    [permKey]: e.target.checked,
                                  },
                                })
                              }
                              className="accent-white w-3.5 h-3.5"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: FULL ROOM SETTINGS & ADD-ONS */}
              {tab === 'room' && (
                <form onSubmit={handleSaveRoom} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">اسم الروم</label>
                      <input
                        type="text"
                        value={roomDraft.name}
                        onChange={(e) => setRoomDraft({ ...roomDraft, name: e.target.value })}
                        className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">
                        وصف / موضوع الروم
                      </label>
                      <input
                        type="text"
                        value={roomDraft.topic}
                        onChange={(e) => setRoomDraft({ ...roomDraft, topic: e.target.value })}
                        className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      الرسالة المثبتة / إعلان الروم (تظهر أعلى الدردشة)
                    </label>
                    <input
                      type="text"
                      value={roomDraft.pinnedMessage}
                      onChange={(e) =>
                        setRoomDraft({ ...roomDraft, pinnedMessage: e.target.value })
                      }
                      placeholder="اتركه فارغاً لإخفاء الإعلان المثبت"
                      className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">
                        الوضع البطيء (ثواني)
                      </label>
                      <select
                        value={roomDraft.slowModeSeconds}
                        onChange={(e) =>
                          setRoomDraft({
                            ...roomDraft,
                            slowModeSeconds: Number(e.target.value),
                          })
                        }
                        className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value={0}>بدون تأخير (0 ثانية)</option>
                        <option value={3}>3 ثوانٍ</option>
                        <option value={5}>5 ثوانٍ</option>
                        <option value={10}>10 ثوانٍ</option>
                        <option value={30}>30 ثانية</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">
                        كلمة مرور دخول الروم (اختياري)
                      </label>
                      <input
                        type="text"
                        value={roomDraft.password || ''}
                        onChange={(e) =>
                          setRoomDraft({ ...roomDraft, password: e.target.value })
                        }
                        placeholder="بدون كلمة مرور"
                        className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-neutral-400 mb-1.5">
                        حجم خط الدردشة
                      </label>
                      <select
                        value={roomDraft.fontSize}
                        onChange={(e) =>
                          setRoomDraft({
                            ...roomDraft,
                            fontSize: e.target.value as 'sm' | 'base' | 'lg',
                          })
                        }
                        className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                      >
                        <option value="sm">صغير</option>
                        <option value="base">متوسط (قياسي)</option>
                        <option value="lg">كبير</option>
                      </select>
                    </div>
                  </div>

                  {/* Feature Toggles */}
                  <div className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-3">
                    <h4 className="text-sm font-bold text-white mb-2">
                      تفعيل / تعطيل خصائص وإضافات الروم
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      {(
                        [
                          ['isLocked', 'قفل الروم (منع إرسال الأعضاء)'],
                          ['allowPhotos', 'السماح بإرسال الصور'],
                          ['allowVideos', 'السماح بإرسال الفيديو'],
                          ['allowEmojis', 'السماح بالإيموجي والملصقات'],
                          ['allowVoice', 'السماح بالرسائل الصوتية والمايك'],
                          ['allowPrivateChat', 'السماح بالمحادثات الخاصة'],
                          ['blockLinks', 'منع إرسال الروابط'],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center justify-between bg-black/60 px-3.5 py-2.5 rounded-lg cursor-pointer"
                        >
                          <span className="text-neutral-200">{label}</span>
                          <input
                            type="checkbox"
                            checked={Boolean(roomDraft[key])}
                            onChange={(e) =>
                              setRoomDraft({ ...roomDraft, [key]: e.target.checked })
                            }
                            className="accent-white w-4 h-4"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Background & Accent Color */}
                  <div className="flex flex-wrap items-center gap-6 bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4">
                    <label className="flex items-center gap-2 text-sm text-neutral-200 cursor-pointer">
                      <span>خلفية الروم:</span>
                      <input
                        type="color"
                        value={roomDraft.backgroundColor}
                        onChange={(e) =>
                          setRoomDraft({ ...roomDraft, backgroundColor: e.target.value })
                        }
                        className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm text-neutral-200 cursor-pointer">
                      <span>اللون المميز:</span>
                      <input
                        type="color"
                        value={roomDraft.accentColor}
                        onChange={(e) =>
                          setRoomDraft({ ...roomDraft, accentColor: e.target.value })
                        }
                        className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setRoomDraft({
                          ...roomDraft,
                          backgroundColor: '#000000',
                          accentColor: '#ffffff',
                        })
                      }
                      className="text-xs text-neutral-400 hover:text-white underline cursor-pointer"
                    >
                      استعادة الأسود الأصلي
                    </button>
                  </div>

                  {/* Banned Words */}
                  <div className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-3">
                    <h4 className="text-sm font-bold text-white">فلتر الكلمات الممنوعة</h4>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newBannedWord}
                        onChange={(e) => setNewBannedWord(e.target.value)}
                        placeholder="أضف كلمة ممنوعة..."
                        className="flex-1 bg-black border border-neutral-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newBannedWord.trim()) return;
                          if (!roomDraft.bannedWords.includes(newBannedWord.trim())) {
                            setRoomDraft({
                              ...roomDraft,
                              bannedWords: [...roomDraft.bannedWords, newBannedWord.trim()],
                            });
                          }
                          setNewBannedWord('');
                        }}
                        className="px-4 py-2 rounded-lg bg-white text-black text-xs font-bold cursor-pointer"
                      >
                        إضافة
                      </button>
                    </div>
                    {roomDraft.bannedWords.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {roomDraft.bannedWords.map((w) => (
                          <span
                            key={w}
                            className="inline-flex items-center gap-1.5 bg-black px-2.5 py-1 rounded-md text-xs text-neutral-200 border border-neutral-700"
                          >
                            <span>{w}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setRoomDraft({
                                  ...roomDraft,
                                  bannedWords: roomDraft.bannedWords.filter((x) => x !== w),
                                })
                              }
                              className="text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleClearRoom}
                      className="px-4 py-2.5 rounded-xl bg-red-950 hover:bg-red-900 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquareOff className="w-4 h-4" />
                      <span>مسح جميع رسائل الروم</span>
                    </button>

                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-bold text-sm cursor-pointer"
                    >
                      حفظ إعدادات الروم
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 4: MULTI-ROOM MANAGEMENT */}
              {tab === 'rooms' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleCreateRoom}
                    className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-3"
                  >
                    <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>إنشاء غرفة جديدة</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={newRoomName}
                        onChange={(e) => setNewRoomName(e.target.value)}
                        placeholder="اسم الغرفة"
                        className="bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newRoomTopic}
                        onChange={(e) => setNewRoomTopic(e.target.value)}
                        placeholder="وصف الغرفة"
                        className="bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!newRoomName.trim()}
                      className="px-5 py-2 rounded-xl bg-white text-black font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      إنشاء الغرفة
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {rooms.map((r) => (
                      <div
                        key={r.id}
                        className={`bg-[#1b1b1b] border rounded-xl p-3.5 flex items-center justify-between gap-3 ${
                          r.id === activeRoom.id ? 'border-white' : 'border-neutral-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm">{r.name}</span>
                            {r.isLocked && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                            {r.id === activeRoom.id && (
                              <span className="text-[11px] text-emerald-400 font-semibold">
                                · الحالية
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-400 mt-0.5">{r.topic}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {r.id !== activeRoom.id && (
                            <button
                              type="button"
                              onClick={() => onSwitchRoom(r.id)}
                              className="px-3 py-1.5 rounded-lg bg-white text-black text-xs font-bold cursor-pointer"
                            >
                              دخول
                            </button>
                          )}
                          {r.id !== 'main-room' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(r.id)}
                              className="p-2 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: SMART BOTS CONFIGURATION */}
              {tab === 'bots' && (
                <form onSubmit={handleSaveBots} className="space-y-5">
                  {/* Social Human-like Bot */}
                  <div className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <Bot className="w-4 h-4 text-purple-400" />
                          <span>بوت الدردشة التفاعلي (شبيه بالبشر)</span>
                        </h4>
                        <p className="text-xs text-neutral-400 mt-1">
                          يرحّب بالأعضاء ويتكلم معهم بشكل طبيعي وعفوي في الروم العام والخاص وكأنه عضو حقيقي.
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer bg-black px-3 py-2 rounded-lg border border-neutral-700">
                        <input
                          type="checkbox"
                          checked={botsDraft.socialBotEnabled}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, socialBotEnabled: e.target.checked })
                          }
                          className="accent-purple-400 w-4 h-4"
                        />
                        <span>{botsDraft.socialBotEnabled ? 'مفعل' : 'متوقف'}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          اسم بوت التفاعل في الروم
                        </label>
                        <input
                          type="text"
                          value={botsDraft.socialBotName}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, socialBotName: e.target.value })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          أسلوب التفاعل التلقائي
                        </label>
                        <select
                          value={botsDraft.socialReplyMode}
                          onChange={(e) =>
                            setBotsDraft({
                              ...botsDraft,
                              socialReplyMode: e.target.value as 'smart' | 'always',
                            })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                        >
                          <option value="smart">ذكي (يرد عند مناداته أو كل بضع ثوانٍ تلقائياً)</option>
                          <option value="always">تفاعلي مستمر (يرد على أغلب الرسائل)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Admin Moderation Bot */}
                  <div className="bg-[#1b1b1b] border border-amber-900/40 rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <Shield className="w-4 h-4 text-amber-400" />
                          <span>بوت الإدارة والحماية التلقائية</span>
                        </h4>
                        <p className="text-xs text-neutral-400 mt-1">
                          يمتلك جميع صلاحيات الإشراف الكاملة (الطرد، الكتم، الحظر، حذف الرسائل، التثبيت، إدارة الغرف والرتب).
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer bg-black px-3 py-2 rounded-lg border border-neutral-700">
                        <input
                          type="checkbox"
                          checked={botsDraft.adminBotEnabled}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, adminBotEnabled: e.target.checked })
                          }
                          className="accent-amber-400 w-4 h-4"
                        />
                        <span>{botsDraft.adminBotEnabled ? 'مفعل' : 'متوقف'}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          اسم بوت الإدارة
                        </label>
                        <input
                          type="text"
                          value={botsDraft.adminBotName}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, adminBotName: e.target.value })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                        />
                      </div>

                      <label className="flex items-center justify-between bg-black/70 border border-neutral-800 px-3.5 py-2.5 rounded-xl cursor-pointer text-xs text-neutral-200">
                        <span>طرد فوري ومباشر لأي لفظ خارج أو شتيمة</span>
                        <input
                          type="checkbox"
                          checked={botsDraft.autoKickOnProfanity}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, autoKickOnProfanity: e.target.checked })
                          }
                          className="accent-red-500 w-4 h-4"
                        />
                      </label>
                    </div>

                    <div className="bg-black/50 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-300 space-y-1.5">
                      <p className="font-bold text-amber-300">صلاحيات بوت الإدارة الممنوحة:</p>
                      <p className="text-neutral-400">
                        • الطرد المباشر عند أي لفظ خارج + حذف الرسالة المسيئة تلقائياً من الروم والخاص والتعليقات.
                      </p>
                      <p className="text-neutral-400">
                        • تنفيذ أوامرك الإدارية مباشرة في الشات مثل: «يا حورس اطرد فلان» أو «اكتم فلان» أو «احظر فلان» أو «اقفل الروم» أو «امسح الشات».
                      </p>
                    </div>
                  </div>

                  {/* Dedicated Question & Quiz Bot */}
                  <div className="bg-[#1b1b1b] border border-emerald-900/50 rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-emerald-400" />
                          <span>بوت الأسئلة والمسابقات التلقائي (❓)</span>
                        </h4>
                        <p className="text-xs text-neutral-400 mt-1">
                          مخصص لطرح الأسئلة في الروم تلقائياً؛ وكل من يجيب إجابة صحيحة ينزل اسمه في قائمة المسابقات ويرتفع تقييمه (+1 ⭐) ويربح كوينزات.
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer bg-black px-3 py-2 rounded-lg border border-neutral-700">
                        <input
                          type="checkbox"
                          checked={botsDraft.quizBotEnabled}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, quizBotEnabled: e.target.checked })
                          }
                          className="accent-emerald-400 w-4 h-4"
                        />
                        <span>{botsDraft.quizBotEnabled ? 'مفعل' : 'متوقف'}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          اسم بوت الأسئلة
                        </label>
                        <input
                          type="text"
                          value={botsDraft.quizBotName}
                          onChange={(e) =>
                            setBotsDraft({ ...botsDraft, quizBotName: e.target.value })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          الفاصل بين الأسئلة
                        </label>
                        <select
                          value={botsDraft.quizIntervalSeconds}
                          onChange={(e) =>
                            setBotsDraft({
                              ...botsDraft,
                              quizIntervalSeconds: Number(e.target.value) || 90,
                            })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                        >
                          <option value={45}>كل 45 ثانية</option>
                          <option value={60}>كل دقيقة</option>
                          <option value={90}>كل 90 ثانية</option>
                          <option value={120}>كل دقيقتين</option>
                          <option value={180}>كل 3 دقائق</option>
                          <option value={300}>كل 5 دقائق</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-neutral-400 mb-1.5">
                          جائزة الإجابة (🪙)
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={5000}
                          value={botsDraft.quizPrizeCoins}
                          onChange={(e) =>
                            setBotsDraft({
                              ...botsDraft,
                              quizPrizeCoins: Number(e.target.value) || 100,
                            })
                          }
                          className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-neutral-400">
                        يمكن للأعضاء أيضاً كتابة «سؤال» في الروم ليرسل لهم البوت سؤالاً فورياً.
                      </span>
                      <button
                        type="button"
                        onClick={handleAskQuizBotNow}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                      >
                        طرح سؤال فوري الآن ❓
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingBots}
                      className="px-6 py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-bold text-sm cursor-pointer disabled:opacity-50"
                    >
                      {savingBots ? 'جاري الحفظ...' : 'حفظ إعدادات البوتات'}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 6: DOWNLOADS, LOGS & SECURITY */}
              {tab === 'logs' && (
                <div className="space-y-5">
                  <div className="bg-[#1b1b1b] border border-emerald-900/50 rounded-xl p-4 space-y-3">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <FileArchive className="w-4 h-4 text-emerald-400" />
                      <span>تنزيل ملف الشات الكامل على جهازك</span>
                    </h4>
                    <p className="text-xs text-neutral-400">
                      نزّل الحزمة الكاملة لتطبيق الدردشة (الواجهة + الخادم + البوتات + الأيقونات + دليل التشغيل) بصيغة ZIP لتشغيله أو رفعه على أي استضافة، أو نزّل نسخة احتياطية من الغرف والرسائل.
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleDownloadExport('zip')}
                        disabled={downloadingType !== null}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingType === 'zip'
                            ? 'جاري تجهيز الحزمة...'
                            : 'تنزيل ملف الشات الكامل (.zip)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadExport('backup')}
                        disabled={downloadingType !== null}
                        className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-semibold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingType === 'backup'
                            ? 'جاري التحميل...'
                            : 'تنزيل نسخة احتياطية للرسائل والأعضاء (.json)'}
                        </span>
                      </button>
                    </div>
                  </div>
                  {adminToken && (
                    <form
                      onSubmit={handleChangeAdminPasscode}
                      className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-3"
                    >
                      <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Unlock className="w-4 h-4 text-amber-400" />
                        <span>تغيير كلمة مرور الإدارة</span>
                      </h4>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={newAdminPasscode}
                          onChange={(e) => setNewAdminPasscode(e.target.value)}
                          placeholder="كلمة المرور الجديدة (4 أحرف أو أكثر)"
                          className="flex-1 bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={newAdminPasscode.trim().length < 4}
                          className="px-4 py-2 rounded-xl bg-white text-black font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          تحديث
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-white">سجل إجراءات الإدارة</h4>
                    {adminLogs.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-4 text-center">
                        لا توجد إجراءات مسجلة حتى الآن
                      </p>
                    ) : (
                      adminLogs.map((log) => (
                        <div
                          key={log.id}
                          className="bg-[#181818] border border-neutral-800 rounded-lg px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold text-amber-300">{log.action}</span>
                            <span className="text-neutral-500 mx-1.5">·</span>
                            <span className="text-white">{log.actorName}</span>
                            {log.targetName && (
                              <>
                                <span className="text-neutral-500 mx-1.5">←</span>
                                <span className="text-sky-300">{log.targetName}</span>
                              </>
                            )}
                            <p className="text-neutral-400 mt-0.5">{log.details}</p>
                          </div>
                          <span className="text-neutral-500 tabular-nums shrink-0">
                            {new Date(log.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB: CONTESTS, LUCK RAFFLE & COINS */}
              {tab === 'contests' && (
                <div className="space-y-4">
                  {onOpenRewardsModal && (
                    <div className="bg-gradient-to-l from-amber-500/20 via-[#1b1b1b] to-[#1b1b1b] border border-amber-400/40 rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <div className="text-xs font-extrabold text-amber-300">
                          مركز الجوائز وعجلة الحظ والمتجر
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          افتح عجلة الحظ، الترتيب العام، أو متجر شراء الألوان والأسماء مباشرة
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRewardsModal('wheel');
                        }}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs cursor-pointer"
                      >
                        فتح مركز الجوائز 🎡
                      </button>
                    </div>
                  )}

                  {/* Active Contest Status */}
                  {activeContest && (
                    <div className="bg-amber-500/15 border border-amber-400/45 rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
                      <div className="space-y-1">
                        <div className="text-xs font-extrabold text-amber-300">
                          مسابقة نشطة حالياً في ({activeRoom.name})
                        </div>
                        <div className="text-sm font-bold text-white">{activeContest.question}</div>
                        <div className="text-xs text-neutral-300">
                          الجائزة: {activeContest.prizeCoins} كوينز 🪙
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleStopContest}
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        إنهاء المسابقة
                      </button>
                    </div>
                  )}

                  {/* Instant Random Raffle */}
                  <div className="bg-[#1b1b1b] border border-amber-400/30 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Gift className="w-5 h-5 text-amber-300" />
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          سحب حظ عشوائي فوري في ({activeRoom.name})
                        </h4>
                        <p className="text-xs text-neutral-400">
                          يختار عضواً متصلاً بالقرعة العشوائية ويمنحه الجائزة أمام الجميع
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-xs text-neutral-300">قيمة الجائزة:</label>
                      <input
                        type="number"
                        min={10}
                        max={10000}
                        value={rafflePrize}
                        onChange={(e) => setRafflePrize(Number(e.target.value) || 100)}
                        className="w-28 bg-black border border-neutral-700 rounded-lg px-3 py-1.5 text-sm text-white tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={handleRunRaffle}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <Gift className="w-4 h-4" />
                        <span>تنفيذ السحب الآن</span>
                      </button>
                    </div>
                  </div>

                  {/* Start Trivia Contest Form */}
                  <form
                    onSubmit={handleStartContest}
                    className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Trophy className="w-5 h-5 text-amber-300" />
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          إطلاق مسابقة سؤال وجائزة في ({activeRoom.name})
                        </h4>
                        <p className="text-xs text-neutral-400">
                          أول عضو يكتب الإجابة الصحيحة في الشات أو نافذة المسابقات يفوز بالكوينز تلقائياً
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={contestQuestion}
                        onChange={(e) => setContestQuestion(e.target.value)}
                        placeholder="اكتب سؤال المسابقة..."
                        className="w-full bg-black border border-neutral-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={contestAnswer}
                          onChange={(e) => setContestAnswer(e.target.value)}
                          placeholder="الإجابة الصحيحة المعتمدة"
                          className="bg-black border border-neutral-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-neutral-300 shrink-0">الجائزة 🪙:</label>
                          <input
                            type="number"
                            min={10}
                            max={10000}
                            value={contestPrize}
                            onChange={(e) => setContestPrize(Number(e.target.value) || 100)}
                            className="flex-1 bg-black border border-neutral-700 rounded-xl px-3 py-2 text-sm text-white tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!contestQuestion.trim() || !contestAnswer.trim()}
                      className="px-5 py-2.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-extrabold text-xs cursor-pointer disabled:opacity-50"
                    >
                      إطلاق المسابقة الآن
                    </button>
                  </form>

                  {/* Quick Question Bank */}
                  <div className="bg-[#1b1b1b] border border-neutral-800 rounded-xl p-4 space-y-2.5">
                    <h4 className="text-xs font-bold text-amber-300">
                      بنك الأسئلة الجاهزة (اضغط للتعبئة السريعة):
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CONTEST_QUESTION_BANK.map((qItem, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setContestQuestion(qItem.question);
                            setContestAnswer(qItem.answer);
                            setContestPrize(qItem.prizeCoins);
                          }}
                          className="p-2.5 rounded-xl bg-black/75 hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/45 text-right transition-colors cursor-pointer space-y-1"
                        >
                          <div className="text-xs font-bold text-white">{qItem.question}</div>
                          <div className="flex items-center justify-between text-[11px] text-neutral-400">
                            <span>الإجابة: {qItem.answer}</span>
                            <span className="text-amber-300 font-bold">{qItem.prizeCoins} 🪙</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
