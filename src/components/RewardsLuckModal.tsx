import React, { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Gift,
  Lock,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  NAME_FONT_PRESETS,
  NAME_FRAME_PRESETS,
  NAME_THEME_PRESETS,
  TEXT_COLOR_PRESETS,
} from '../constants/nameThemes';
import {
  INITIAL_USER_COINS,
  LUCK_WHEEL_SEGMENTS,
  WHEEL_COOLDOWN_MS,
  getItemPrice,
  isItemUnlocked,
} from '../constants/rewardsCatalog';
import {
  BUBBLE_COLOR_PRESETS,
  type ActiveContest,
  type ContestWinnerEntry,
  type RankConfig,
  type UserProfile,
} from '../types';
import { StyledMemberName } from './StyledMemberName';

export interface WheelSpinResult {
  segmentIndex: number;
  coinsWon: number;
  label: string;
  newBalance: number;
  nextSpinAt: number;
  timestamp: number;
}

interface RewardsLuckModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'wheel' | 'contests' | 'store';
  currentUser: UserProfile;
  users: UserProfile[];
  ranks: RankConfig[];
  activeContest: ActiveContest | null;
  contestWinners?: ContestWinnerEntry[];
  wheelResult: WheelSpinResult | null;
  onSpinWheel: () => void;
  onBuyItem: (itemKey: string) => void;
  onAnswerContest: (answer: string) => void;
  onOpenAdminContests?: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSector(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', cx, cy, 'L', start.x, start.y, 'A', r, r, 0, largeArc, 0, end.x, end.y, 'Z'].join(' ');
}

export const RewardsLuckModal: React.FC<RewardsLuckModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'wheel',
  currentUser,
  users,
  ranks,
  activeContest,
  contestWinners = [],
  wheelResult,
  onSpinWheel,
  onBuyItem,
  onAnswerContest,
  onOpenAdminContests,
}) => {
  const [tab, setTab] = useState<'wheel' | 'contests' | 'store'>(initialTab);
  const [leaderboardMode, setLeaderboardMode] = useState<'contests' | 'coins'>('contests');
  const [storeCategory, setStoreCategory] = useState<'theme' | 'font' | 'frame' | 'text' | 'bubble'>(
    'theme'
  );
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [shownResult, setShownResult] = useState<WheelSpinResult | null>(null);
  const [contestAnswer, setContestAnswer] = useState('');
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setShownResult(null);
    }
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!wheelResult) return;
    const sliceDeg = 360 / LUCK_WHEEL_SEGMENTS.length;
    const targetSliceCenter = wheelResult.segmentIndex * sliceDeg + sliceDeg / 2;
    const alignAngle = (360 - targetSliceCenter) % 360;
    setSpinning(true);
    setShownResult(null);
    setWheelRotation((prev) => {
      const base = Math.ceil(prev / 360) * 360 + 1800; // 5 full rotations + target slice
      return base + alignAngle;
    });
    const timer = setTimeout(() => {
      setSpinning(false);
      setShownResult(wheelResult);
    }, 4100);
    return () => clearTimeout(timer);
  }, [wheelResult]);

  if (!isOpen) return null;

  const userCoins = typeof currentUser.coins === 'number' ? currentUser.coins : INITIAL_USER_COINS;
  const lastSpinAt = currentUser.lastLuckSpinAt || 0;
  const remainingMs = Math.max(0, WHEEL_COOLDOWN_MS - (nowTick - lastSpinAt));
  const canSpin = remainingMs === 0 && !spinning;

  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  const cooldownLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const currentRank = ranks.find((r) => r.id === currentUser.rankId) || ranks[0];
  const canLaunchAdminContests =
    currentRank.permissions.canPinMessages || currentRank.permissions.canManageRanks;

  const coinsLeaderboard = [...users]
    .filter((u) => !u.isBot && !u.isBanned)
    .sort((a, b) => (b.coins ?? INITIAL_USER_COINS) - (a.coins ?? INITIAL_USER_COINS))
    .slice(0, 10);

  const contestChampions = [...users]
    .filter((u) => !u.isBot && !u.isBanned)
    .sort((a, b) => {
      const scoreA = (a.contestWins || 0) * 100 + (a.stars || 0);
      const scoreB = (b.contestWins || 0) * 100 + (b.stars || 0);
      return scoreB - scoreA;
    })
    .slice(0, 10);

  const displayedLeaderboard =
    leaderboardMode === 'contests' ? contestChampions : coinsLeaderboard;

  const previewName = currentUser.name.trim() || 'اسمك';

  const handleContestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contestAnswer.trim()) return;
    onAnswerContest(contestAnswer.trim());
    setContestAnswer('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] bg-[#0b0b0b] border border-amber-400/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Luxury Pharaonic Header */}
        <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-l from-amber-500/15 via-black to-black flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/45 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                قائمة الجوائز والحظ والمسابقات
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                اجمع الكوينزات واشترِ ألوان وأشكال الاسم الفاخرة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/50 flex items-center gap-1.5 text-amber-200 font-extrabold text-xs sm:text-sm tabular-nums shadow">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{userCoins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 py-2 border-b border-white/10 grid grid-cols-3 gap-1.5 bg-black/50 shrink-0">
          <button
            type="button"
            onClick={() => setTab('wheel')}
            className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              tab === 'wheel'
                ? 'bg-amber-400 text-black shadow'
                : 'bg-white/5 hover:bg-white/10 text-neutral-300'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>عجلة الحظ</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('contests')}
            className={`relative py-2 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              tab === 'contests'
                ? 'bg-amber-400 text-black shadow'
                : 'bg-white/5 hover:bg-white/10 text-neutral-300'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>المسابقات والترتيب</span>
            {activeContest && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('store')}
            className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              tab === 'store'
                ? 'bg-amber-400 text-black shadow'
                : 'bg-white/5 hover:bg-white/10 text-neutral-300'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>متجر الجوائز</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: WHEEL OF LUCK */}
          {tab === 'wheel' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="text-center space-y-1">
                <h3 className="text-base font-extrabold text-amber-300">
                  عجلة الحظ الفرعونية 🎡
                </h3>
                <p className="text-xs text-neutral-400">
                  أدر العجلة كل 5 دقائق واربح حتى 500 كوينز دفعة واحدة!
                </p>
              </div>

              {/* Wheel Wrapper with Top Golden Pointer */}
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center select-none">
                {/* Pointer Arrow */}
                <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]">
                  <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-amber-300" />
                </div>

                {/* Outer Gold Glow Ring */}
                <div className="w-full h-full rounded-full p-1.5 bg-gradient-to-tr from-amber-600 via-yellow-300 to-amber-500 shadow-[0_0_30px_rgba(251,191,36,0.3)]">
                  <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full rounded-full"
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      transition: spinning
                        ? 'transform 4s cubic-bezier(0.12, 0.85, 0.16, 1)'
                        : 'none',
                    }}
                  >
                    {LUCK_WHEEL_SEGMENTS.map((seg, i) => {
                      const sliceDeg = 360 / LUCK_WHEEL_SEGMENTS.length;
                      const startAngle = i * sliceDeg;
                      const endAngle = startAngle + sliceDeg;
                      const midAngle = startAngle + sliceDeg / 2;
                      return (
                        <g key={seg.index}>
                          <path
                            d={describeSector(100, 100, 98, startAngle, endAngle)}
                            fill={seg.color}
                            stroke="#fbbf24"
                            strokeWidth="1.2"
                          />
                          <text
                            x="100"
                            y="34"
                            fill={seg.textColor}
                            fontSize="8.5"
                            fontWeight="800"
                            textAnchor="middle"
                            transform={`rotate(${midAngle} 100 100)`}
                          >
                            {seg.label}
                          </text>
                        </g>
                      );
                    })}
                    <circle
                      cx="100"
                      cy="100"
                      r="18"
                      fill="#0d0d0d"
                      stroke="#fbbf24"
                      strokeWidth="3"
                    />
                    <text
                      x="100"
                      y="104"
                      fill="#fde047"
                      fontSize="12"
                      fontWeight="900"
                      textAnchor="middle"
                    >
                      ☥
                    </text>
                  </svg>
                </div>
              </div>

              {shownResult && (
                <div
                  className={`px-4 py-2.5 rounded-2xl border text-center text-sm font-bold shadow-lg ${
                    shownResult.coinsWon > 0
                      ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-200'
                      : 'bg-neutral-900 border-white/15 text-neutral-300'
                  }`}
                >
                  {shownResult.coinsWon > 0
                    ? `🎉 مبروك! ربحت ${shownResult.coinsWon} كوينز 🪙 — رصيدك الآن ${shownResult.newBalance}`
                    : '✨ حظ أوفر في اللفة القادمة!'}
                </div>
              )}

              <button
                type="button"
                disabled={!canSpin}
                onClick={onSpinWheel}
                className={`px-7 py-3 rounded-full font-extrabold text-sm flex items-center gap-2 transition-all shadow-xl ${
                  canSpin
                    ? 'bg-gradient-to-l from-amber-500 via-yellow-400 to-amber-500 text-black hover:scale-105 active:scale-95 cursor-pointer'
                    : 'bg-neutral-800 text-neutral-400 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                {spinning ? (
                  <span>جاري السحب...</span>
                ) : remainingMs > 0 ? (
                  <span className="tabular-nums">اللفة القادمة خلال {cooldownLabel}</span>
                ) : (
                  <span>لف عجلة الحظ الآن!</span>
                )}
              </button>
            </div>
          )}

          {/* TAB 2: CONTESTS & LEADERBOARD */}
          {tab === 'contests' && (
            <div className="space-y-5">
              {/* Active Contest Section */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-500/15 via-black to-amber-900/10 border border-amber-400/35 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-300" />
                    <h3 className="text-sm font-extrabold text-white">مسابقة الروم المباشرة</h3>
                  </div>
                  {canLaunchAdminContests && onOpenAdminContests && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminContests();
                      }}
                      className="px-3 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-200 text-[11px] font-bold cursor-pointer"
                    >
                      إدارة المسابقات
                    </button>
                  )}
                </div>

                {activeContest ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-neutral-400">من: {activeContest.createdBy}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-black font-extrabold tabular-nums">
                        🏆 الجائزة: {activeContest.prizeCoins} كوينز
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-black/75 border border-white/15 text-sm font-bold text-white leading-relaxed">
                      {activeContest.question}
                    </div>

                    <form onSubmit={handleContestSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={contestAnswer}
                        onChange={(e) => setContestAnswer(e.target.value)}
                        placeholder="اكتب إجابتك هنا (أو في الروم العام)..."
                        className="flex-1 bg-black border border-white/20 focus:border-amber-400 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!contestAnswer.trim()}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إجابة</span>
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="py-4 text-center space-y-1">
                    <p className="text-xs sm:text-sm text-neutral-300">
                      لا توجد مسابقة سؤال نشطة في هذا الروم حالياً.
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      يمكن للمشرفين إطلاق مسابقة أو سحب عشوائي في أي لحظة من لوحة الإدارة!
                    </p>
                  </div>
                )}
              </div>

              {/* Recent Contest Winners List (Who Answered Right) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <Trophy className="w-4 h-4" />
                    <span>قائمة المسابقات (أصحاب الإجابات الصحيحة)</span>
                  </div>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    {contestWinners.length} فائز
                  </span>
                </div>

                {contestWinners.length === 0 ? (
                  <div className="rounded-xl bg-black/60 border border-white/10 p-3 text-center text-xs text-neutral-400">
                    لم يسجل فائزون بعد — أجب على سؤال البوت أو المسابقة لتظهر هنا ويرتفع تقييمك ⭐!
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {contestWinners.slice(0, 20).map((entry) => {
                      const matchedUser = users.find((u) => u.id === entry.userId);
                      return (
                        <div
                          key={entry.id}
                          className="rounded-xl px-3 py-2 bg-black/75 border border-emerald-500/25 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                              {entry.userAvatar || matchedUser?.avatarUrl ? (
                                <img
                                  src={matchedUser?.avatarUrl || entry.userAvatar}
                                  alt={entry.userName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <User className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                <StyledMemberName
                                  name={matchedUser?.name || entry.userName}
                                  nameThemeId={matchedUser?.nameThemeId}
                                  nameFontId={matchedUser?.nameFontId}
                                  nameFrameId={matchedUser?.nameFrameId}
                                />
                              </div>
                              <div className="text-[10px] text-neutral-400 truncate">
                                ✓ {entry.question}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2 py-0.5 rounded-full bg-yellow-400/15 border border-yellow-400/40 text-yellow-200 text-[10px] font-extrabold tabular-nums">
                              +{entry.starsGained} ⭐
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-extrabold tabular-nums">
                              +{entry.prizeCoins} 🪙
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Leaderboard Toggle: Champions & Rating vs Coins */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Crown className="w-4 h-4" />
                    <span>
                      {leaderboardMode === 'contests'
                        ? 'ترتيب الأبطال والتقييم'
                        : 'قائمة الأثرياء (الكوينزات)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 bg-black/70 border border-white/10 rounded-full p-0.5">
                    <button
                      type="button"
                      onClick={() => setLeaderboardMode('contests')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        leaderboardMode === 'contests'
                          ? 'bg-amber-400 text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      التقييم والمسابقات ⭐
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeaderboardMode('coins')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        leaderboardMode === 'coins'
                          ? 'bg-amber-400 text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      الكوينزات 🪙
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {displayedLeaderboard.map((u, idx) => {
                    const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                    const uCoins = u.coins ?? INITIAL_USER_COINS;
                    const uWins = u.contestWins || 0;
                    const uStars = u.stars || 0;
                    return (
                      <div
                        key={u.id}
                        className={`rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2 ${
                          u.id === currentUser.id
                            ? 'bg-amber-500/15 border-amber-400/50'
                            : 'bg-black/70 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                              idx === 0
                                ? 'bg-amber-400 text-black'
                                : idx === 1
                                  ? 'bg-neutral-300 text-black'
                                  : idx === 2
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-neutral-800 text-neutral-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="w-9 h-9 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-white truncate">
                              <StyledMemberName
                                name={u.name}
                                nameThemeId={u.nameThemeId}
                                nameFontId={u.nameFontId}
                                nameFrameId={u.nameFrameId}
                              />
                            </div>
                            {uRank.enabled && (
                              <div
                                className="text-[10px] font-semibold"
                                style={{ color: uRank.badgeColor }}
                              >
                                {uRank.name}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="px-2 py-1 rounded-full bg-yellow-400/15 border border-yellow-400/35 text-yellow-200 text-[11px] font-extrabold flex items-center gap-1 tabular-nums">
                            <Star className="w-3 h-3 text-yellow-300 fill-yellow-300" />
                            <span>{uStars}</span>
                          </div>
                          {leaderboardMode === 'contests' ? (
                            <div className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[11px] font-extrabold flex items-center gap-1 tabular-nums">
                              <Trophy className="w-3 h-3 text-emerald-300" />
                              <span>{uWins} فوز</span>
                            </div>
                          ) : (
                            <div className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs font-extrabold flex items-center gap-1 tabular-nums">
                              <Coins className="w-3.5 h-3.5 text-amber-300" />
                              <span>{uCoins}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: REWARDS STORE */}
          {tab === 'store' && (
            <div className="space-y-3">
              {/* Store Category Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'theme' as const, label: 'ألوان وسمات الاسم' },
                  { id: 'font' as const, label: 'أشكال الخطوط' },
                  { id: 'frame' as const, label: 'الزخارف والإطارات' },
                  { id: 'text' as const, label: 'ألوان النص' },
                  { id: 'bubble' as const, label: 'ألوان المستطيل' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setStoreCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      storeCategory === cat.id
                        ? 'bg-amber-400 text-black'
                        : 'bg-white/10 hover:bg-white/15 text-neutral-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Store Items Grid */}
              {storeCategory === 'theme' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {NAME_THEME_PRESETS.map((t) => {
                    const key = `theme:${t.id}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(currentUser, key);
                    const equipped = (currentUser.nameThemeId || 'classic') === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-black/75 border-white/12'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-neutral-400">{t.label}</div>
                          <div className="text-sm truncate">
                            <StyledMemberName
                              name={previewName}
                              nameThemeId={t.id}
                              nameFontId={currentUser.nameFontId}
                              nameFrameId="none"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyItem(key)}
                          disabled={!owned && userCoins < price}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : owned
                                ? 'bg-white text-black hover:bg-neutral-200'
                                : 'bg-amber-400 text-black hover:bg-amber-300'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مفعل</span>
                            </>
                          ) : owned ? (
                            <span>تفعيل</span>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{price} 🪙</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {storeCategory === 'font' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {NAME_FONT_PRESETS.map((f) => {
                    const key = `font:${f.id}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(currentUser, key);
                    const equipped = (currentUser.nameFontId || 'cairo') === f.id;
                    return (
                      <div
                        key={f.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-black/75 border-white/12'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-neutral-400">{f.label}</div>
                          <div className="text-base truncate">
                            <StyledMemberName
                              name={previewName}
                              nameThemeId={currentUser.nameThemeId}
                              nameFontId={f.id}
                              nameFrameId="none"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyItem(key)}
                          disabled={!owned && userCoins < price}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : owned
                                ? 'bg-white text-black hover:bg-neutral-200'
                                : 'bg-amber-400 text-black hover:bg-amber-300'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مفعل</span>
                            </>
                          ) : owned ? (
                            <span>تفعيل</span>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{price} 🪙</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {storeCategory === 'frame' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {NAME_FRAME_PRESETS.map((fr) => {
                    const key = `frame:${fr.id}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(currentUser, key);
                    const equipped = (currentUser.nameFrameId || 'none') === fr.id;
                    return (
                      <div
                        key={fr.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-black/75 border-white/12'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-neutral-400">{fr.label}</div>
                          <div className="text-xs sm:text-sm truncate">
                            <StyledMemberName
                              name={previewName}
                              nameThemeId={currentUser.nameThemeId}
                              nameFontId={currentUser.nameFontId}
                              nameFrameId={fr.id}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyItem(key)}
                          disabled={!owned && userCoins < price}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : owned
                                ? 'bg-white text-black hover:bg-neutral-200'
                                : 'bg-amber-400 text-black hover:bg-amber-300'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مفعل</span>
                            </>
                          ) : owned ? (
                            <span>تفعيل</span>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{price} 🪙</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {storeCategory === 'text' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TEXT_COLOR_PRESETS.map((tc) => {
                    const key = `text:${tc.value}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(currentUser, key);
                    const equipped = (currentUser.customTextColor || '') === tc.value;
                    return (
                      <div
                        key={tc.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-black/75 border-white/12'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-full shrink-0 border border-white/30"
                            style={{ background: tc.swatch }}
                          />
                          <span className="text-xs font-bold text-white truncate">{tc.label}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyItem(key)}
                          disabled={!owned && userCoins < price}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : owned
                                ? 'bg-white text-black hover:bg-neutral-200'
                                : 'bg-amber-400 text-black hover:bg-amber-300'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مفعل</span>
                            </>
                          ) : owned ? (
                            <span>تفعيل</span>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{price} 🪙</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {storeCategory === 'bubble' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {BUBBLE_COLOR_PRESETS.map((bc) => {
                    const key = `bubble:${bc}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(currentUser, key);
                    const equipped = currentUser.customBubbleColor === bc;
                    return (
                      <div
                        key={bc}
                        className={`p-3 rounded-2xl border flex flex-col gap-2 ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-black/75 border-white/12'
                        }`}
                      >
                        <div
                          className="h-8 rounded-lg border border-white/25"
                          style={{ backgroundColor: bc }}
                        />
                        <button
                          type="button"
                          onClick={() => onBuyItem(key)}
                          disabled={!owned && userCoins < price}
                          className={`w-full py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : owned
                                ? 'bg-white text-black hover:bg-neutral-200'
                                : 'bg-amber-400 text-black hover:bg-amber-300'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مفعل</span>
                            </>
                          ) : owned ? (
                            <span>تفعيل</span>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{price} 🪙</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
