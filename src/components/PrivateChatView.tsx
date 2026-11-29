import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  CheckCheck,
  ChevronRight,
  Reply,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { ChatRoom, PrivateMessage, RankConfig, UserProfile } from '../types';
import { extractYouTubeVideos } from '../utils/youtube';
import {
  ColorfulWords,
  getBubblePalette,
  getColorfulBubbleStyle,
  isPresetBubbleColor,
} from './ColorfulBubbleText';
import { Html5AnimatedEmoji } from './Html5AnimatedEmoji';
import { StyledMemberName } from './StyledMemberName';

const REACTION_EMOJIS = ['❤️', '👏', '😂', '🔥', '⭐'];

function formatSnippet(rawText?: string, fallbackLabel = 'رسالة'): string {
  if (!rawText) return fallbackLabel;
  const { videos, cleanedText } = extractYouTubeVideos(rawText);
  if (videos.length > 0) {
    return cleanedText ? `🎬 ${cleanedText}` : '🎬 فيديو يوتيوب';
  }
  return rawText;
}

interface PrivateChatViewProps {
  currentUser: UserProfile;
  targetUser: UserProfile | null;
  allUsers: UserProfile[];
  ranks: RankConfig[];
  activeRoom: ChatRoom;
  privateMessages: PrivateMessage[];
  activeMsgActionsId: string | null;
  onSetActiveMsgActionsId: React.Dispatch<React.SetStateAction<string | null>>;
  onSelectPartner: (user: UserProfile | null) => void;
  onExitToPublicRoom: () => void;
  onViewProfile: (user: UserProfile) => void;
  onReactPrivateMessage: (messageId: string, emoji: string) => void;
  onDeletePrivateMessage: (messageId: string) => void;
  onReplyToMessage: (reply: { id: string; senderName: string; text: string }) => void;
  onCopyNameToInput: (senderName: string) => void;
  onOpenLightbox: (url: string) => void;
  endRef: React.RefObject<HTMLDivElement | null>;
}

export const PrivateChatView: React.FC<PrivateChatViewProps> = ({
  currentUser,
  targetUser,
  allUsers,
  ranks,
  activeRoom,
  privateMessages,
  activeMsgActionsId,
  onSetActiveMsgActionsId,
  onSelectPartner,
  onExitToPublicRoom,
  onViewProfile,
  onReactPrivateMessage,
  onDeletePrivateMessage,
  onReplyToMessage,
  onCopyNameToInput,
  onOpenLightbox,
  endRef,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showPartnerMenu, setShowPartnerMenu] = useState(false);

  const availableMembers = useMemo(
    () =>
      allUsers.filter(
        (u) => u.id !== currentUser.id && !u.isBanned && u.privateChatSetting === 'allow'
      ),
    [allUsers, currentUser.id]
  );

  // Build sorted recent threads (by latest message time)
  const { recentThreads, otherMembers, totalUnread } = useMemo(() => {
    const latestByPartner = new Map<string, PrivateMessage>();
    const unreadByPartner = new Map<string, number>();
    let unreadSum = 0;

    for (const pm of privateMessages) {
      const partnerId = pm.fromId === currentUser.id ? pm.toId : pm.fromId;
      if (partnerId === currentUser.id) continue;
      const prev = latestByPartner.get(partnerId);
      if (!prev || pm.createdAt >= prev.createdAt) {
        latestByPartner.set(partnerId, pm);
      }
      if (pm.fromId === partnerId && pm.toId === currentUser.id && !pm.read) {
        unreadByPartner.set(partnerId, (unreadByPartner.get(partnerId) || 0) + 1);
        unreadSum += 1;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = (u: UserProfile) =>
      !q || u.name.toLowerCase().includes(q) || (u.status || '').toLowerCase().includes(q);

    const threads: Array<{
      user: UserProfile;
      lastMessage: PrivateMessage;
      unread: number;
    }> = [];

    for (const [partnerId, lastMsg] of latestByPartner.entries()) {
      const userObj = allUsers.find((u) => u.id === partnerId);
      if (!userObj || userObj.isBanned || !matchesSearch(userObj)) continue;
      threads.push({
        user: userObj,
        lastMessage: lastMsg,
        unread: unreadByPartner.get(partnerId) || 0,
      });
    }

    threads.sort((a, b) => b.lastMessage.createdAt - a.lastMessage.createdAt);

    const threadIds = new Set(threads.map((t) => t.user.id));
    const others = availableMembers
      .filter((u) => !threadIds.has(u.id) && matchesSearch(u))
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        const ra = ranks.find((r) => r.id === a.rankId)?.order || 1;
        const rb = ranks.find((r) => r.id === b.rankId)?.order || 1;
        return rb - ra;
      });

    return { recentThreads: threads, otherMembers: others, totalUnread: unreadSum };
  }, [allUsers, availableMembers, currentUser.id, privateMessages, ranks, searchQuery]);

  const activePrivateMsgs = useMemo(() => {
    if (!targetUser) return [];
    return privateMessages.filter(
      (pm) =>
        (pm.fromId === currentUser.id && pm.toId === targetUser.id) ||
        (pm.fromId === targetUser.id && pm.toId === currentUser.id)
    );
  }, [currentUser.id, privateMessages, targetUser]);

  const fontSizeClass =
    activeRoom.fontSize === 'sm'
      ? 'text-xs'
      : activeRoom.fontSize === 'lg'
        ? 'text-base'
        : 'text-sm';

  if (!targetUser) {
    return (
      <>
        {/* Full-Width Header Strip matching screenshot: المحادثات الخاصة */}
        <div className="relative z-20 w-full px-4 py-2.5 bg-[#23252b] border-y border-white/15 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              المحادثات الخاصة
            </h2>
            {totalUnread > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 text-black text-[11px] font-bold flex items-center justify-center tabular-nums">
                {totalUnread}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowSearchBar((v) => !v);
              if (showSearchBar) setSearchQuery('');
            }}
            aria-label="بحث في المحادثات"
            title="بحث"
            className="w-8 h-8 rounded-lg hover:bg-white/10 text-neutral-200 hover:text-amber-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            {showSearchBar ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>

        {showSearchBar && (
          <div className="relative z-20 w-full px-3.5 py-2 bg-[#14161c] border-b border-white/10 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن عضو بالاسم..."
                autoFocus
                className="w-full bg-[#0b0c10] border border-white/15 focus:border-amber-400/70 rounded-lg pr-9 pl-8 py-1.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Stacked Vertical Conversations List (Square Avatar + Name + Date & Time) */}
        <main className="relative z-10 flex-1 w-full overflow-y-auto bg-[#0b0c10] pb-6">
          {recentThreads.length > 0 && (
            <div className="divide-y divide-white/10">
              {recentThreads.map(({ user: partner, lastMessage, unread }) => {
                const datePart = new Date(lastMessage.createdAt).toLocaleDateString('ar-EG', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                });
                const timePart = new Date(lastMessage.createdAt).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <button
                    key={partner.id}
                    type="button"
                    onClick={() => onSelectPartner(partner)}
                    className="w-full px-3.5 py-2.5 hover:bg-white/5 active:bg-white/10 flex items-center gap-3 text-right cursor-pointer transition-colors"
                  >
                    <div className="relative shrink-0">
                      <div className="w-14 h-14 rounded-sm bg-white text-black overflow-hidden flex items-center justify-center border border-white/25 shadow">
                        {partner.avatarUrl ? (
                          <img
                            src={partner.avatarUrl}
                            alt={partner.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-7 h-7" />
                        )}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0b0c10] ${
                          partner.isOnline ? 'bg-emerald-400' : 'bg-neutral-500'
                        }`}
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <span className="font-bold text-sm sm:text-base text-white block truncate min-w-0">
                            <StyledMemberName
                              name={partner.name}
                              nameThemeId={partner.nameThemeId}
                              nameFontId={partner.nameFontId}
                              nameFrameId={partner.nameFrameId}
                              fallbackColor="#ffffff"
                            />
                          </span>
                          {partner.isBot && (
                            <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          )}
                        </div>

                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 text-black text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>

                      <div className="text-xs sm:text-sm text-neutral-300 tabular-nums">
                        {datePart} {timePart}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Available Members to Start a New Private Chat (same clean stacked list style) */}
          {otherMembers.length > 0 && (
            <section className="mt-1">
              {recentThreads.length > 0 && (
                <div className="px-4 py-2 bg-[#16181f] border-y border-white/10 text-xs font-semibold text-neutral-300">
                  بدء محادثة جديدة
                </div>
              )}
              <div className="divide-y divide-white/10">
                {otherMembers.map((u) => {
                  const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onSelectPartner(u)}
                      className="w-full px-3.5 py-2.5 hover:bg-white/5 active:bg-white/10 flex items-center gap-3 text-right cursor-pointer transition-colors"
                    >
                      <div className="relative shrink-0">
                        <div className="w-14 h-14 rounded-sm bg-white text-black overflow-hidden flex items-center justify-center border border-white/25 shadow">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-7 h-7" />
                          )}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0b0c10] ${
                            u.isOnline ? 'bg-emerald-400' : 'bg-neutral-500'
                          }`}
                        />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <span className="font-bold text-sm sm:text-base text-white block truncate min-w-0">
                            <StyledMemberName
                              name={u.name}
                              nameThemeId={u.nameThemeId}
                              nameFontId={u.nameFontId}
                              nameFrameId={u.nameFrameId}
                              fallbackColor="#ffffff"
                            />
                          </span>
                          {u.isBot && <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-neutral-300 truncate">
                          {uRank.enabled && (
                            <span className="font-semibold shrink-0" style={{ color: uRank.badgeColor }}>
                              {uRank.name}
                            </span>
                          )}
                          <span className="text-neutral-500">·</span>
                          <span className="truncate">
                            {u.isOnline ? 'متصل الآن' : 'غير متصل'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentThreads.length === 0 && otherMembers.length === 0 && (
            <div className="p-8 text-center text-xs sm:text-sm text-neutral-400">
              {searchQuery.trim()
                ? 'لا يوجد أعضاء مطابقون لبحثك'
                : 'لا توجد محادثات خاصة أو أعضاء متاحون حالياً'}
            </div>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      {/* Clean Full-Width Partner Strip: Back Arrow + Avatar + Clear Member Name Only on right; Settings & Close on left */}
      <div className="relative z-20 w-full px-3 py-2 bg-[#1c1e24] border-y border-amber-400/25 shadow-sm flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => {
              setShowPartnerMenu(false);
              onSelectPartner(null);
            }}
            aria-label="العودة للمحادثات"
            title="العودة للمحادثات"
            className="w-8 h-8 rounded-lg hover:bg-white/10 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => onViewProfile(targetUser)}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-right cursor-pointer group"
          >
            <div className="relative shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-black overflow-hidden flex items-center justify-center border border-amber-300/75 group-hover:scale-105 transition-transform">
                {targetUser.avatarUrl ? (
                  <img
                    src={targetUser.avatarUrl}
                    alt={targetUser.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </div>
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#1c1e24] ${
                  targetUser.isOnline ? 'bg-emerald-400' : 'bg-neutral-500'
                }`}
              />
            </div>

            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <span className="text-sm sm:text-base font-bold text-white block truncate min-w-0 group-hover:underline">
                <StyledMemberName
                  name={targetUser.name}
                  nameThemeId={targetUser.nameThemeId}
                  nameFontId={targetUser.nameFontId}
                  nameFrameId={targetUser.nameFrameId}
                  fallbackColor="#ffffff"
                />
              </span>
              {targetUser.isBot && <Bot className="w-4 h-4 text-sky-400 shrink-0" />}
            </div>
          </button>
        </div>

        <div className="relative flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowPartnerMenu((v) => !v)}
            aria-label="خيارات المحادثة"
            title="خيارات العضو"
            className="w-8 h-8 rounded-lg hover:bg-white/10 text-neutral-300 hover:text-amber-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4 stroke-[2.2]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPartnerMenu(false);
              onExitToPublicRoom();
            }}
            aria-label="إغلاق الخاص والعودة للروم العام"
            title="إغلاق الخاص والعودة للروم العام"
            className="w-8 h-8 rounded-lg hover:bg-red-500/20 text-neutral-300 hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>

          {showPartnerMenu && (
            <div
              dir="rtl"
              className="absolute top-10 left-0 w-48 bg-[#14151a] border border-amber-400/30 rounded-xl shadow-2xl py-1.5 z-30"
            >
              <button
                type="button"
                onClick={() => {
                  setShowPartnerMenu(false);
                  onViewProfile(targetUser);
                }}
                className="w-full px-3.5 py-2 text-right text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                عرض الملف الشخصي
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPartnerMenu(false);
                  onCopyNameToInput(targetUser.name);
                }}
                className="w-full px-3.5 py-2 text-right text-xs font-semibold text-amber-300 hover:bg-white/10 cursor-pointer"
              >
                نسخ الاسم للمحادثة
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPartnerMenu(false);
                  onSelectPartner(null);
                }}
                className="w-full px-3.5 py-2 text-right text-xs font-semibold text-neutral-300 hover:bg-white/10 cursor-pointer"
              >
                قائمة المحادثات
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Standalone Opaque Private Conversation Feed (Completely hides Public Room) */}
      <main
        className="relative z-10 flex-1 w-full overflow-y-auto px-3 sm:px-5 py-3 space-y-3 bg-[#0b0c10]"
        onClick={() => {
          if (showPartnerMenu) setShowPartnerMenu(false);
          if (activeMsgActionsId) onSetActiveMsgActionsId(null);
        }}
      >
        {activePrivateMsgs.length === 0 ? (
          <div className="pt-6 text-center space-y-2">
            <span className="inline-block px-3.5 py-1 rounded-md bg-white/10 text-neutral-200 text-xs font-semibold tabular-nums">
              {new Date().toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
              })}
            </span>
            <div>
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-300">
                ابدأ المحادثة الخاصة مع {targetUser.name}
              </span>
            </div>
          </div>
        ) : (
          activePrivateMsgs.map((pm, idx) => {
            const isMine = pm.fromId === currentUser.id;
            const senderObj =
              allUsers.find((u) => u.id === pm.fromId) || (isMine ? currentUser : targetUser);
            const senderRank =
              ranks.find((r) => r.id === (pm.senderRankId || senderObj.rankId)) || ranks[0];
            const baseColor = isPresetBubbleColor(pm.bubbleColor)
              ? pm.bubbleColor
              : isPresetBubbleColor(senderObj.customBubbleColor)
                ? senderObj.customBubbleColor
                : senderRank.bubbleColor;
            const palette = getBubblePalette(baseColor);

            const currentDateLabel = new Date(pm.createdAt).toLocaleDateString('ar-EG', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
            });
            const prevDateLabel =
              idx > 0
                ? new Date(activePrivateMsgs[idx - 1].createdAt).toLocaleDateString('ar-EG', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                  })
                : '';
            const showDateHeader = idx === 0 || currentDateLabel !== prevDateLabel;

            return (
              <React.Fragment key={pm.id}>
                {showDateHeader && (
                  <div className="flex justify-center py-1">
                    <span className="px-3 py-1 rounded-md bg-[#ededed] text-[#262626] text-xs font-bold tabular-nums shadow-sm">
                      {currentDateLabel}
                    </span>
                  </div>
                )}

                <div
                  className={`flex items-start gap-2.5 ${isMine ? 'flex-row' : 'flex-row-reverse'}`}
                >
                  <button
                    type="button"
                    onClick={() => onViewProfile(senderObj)}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0 border-2 border-amber-300/75 shadow-lg cursor-pointer hover:scale-105 transition-transform"
                  >
                    {senderObj.avatarUrl || pm.fromAvatar ? (
                      <img
                        src={senderObj.avatarUrl || pm.fromAvatar}
                        alt={pm.fromName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6" />
                    )}
                  </button>

                  <div
                    className={`flex flex-col min-w-0 max-w-[calc(100%-64px)] sm:max-w-[74%] ${
                      isMine ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetActiveMsgActionsId((prev) => (prev === pm.id ? null : pm.id));
                      }}
                      style={getColorfulBubbleStyle(baseColor)}
                      className={`relative w-fit min-w-[165px] max-w-full rounded-md px-3 py-2 cursor-pointer ${
                        isMine ? 'animate-bubble-expand' : 'animate-bubble-expand-own'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute top-3 w-0 h-0 border-y-[6px] border-y-transparent ${
                          isMine ? '-right-[6px] border-l-[7px]' : '-left-[6px] border-r-[7px]'
                        }`}
                        style={
                          isMine
                            ? { borderLeftColor: palette.bg }
                            : { borderRightColor: palette.bg }
                        }
                      />

                      <div className="flex items-center justify-between gap-4 mb-1 text-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isMine) {
                              onCopyNameToInput(senderObj.name || pm.fromName);
                            } else {
                              onViewProfile(senderObj);
                            }
                          }}
                          title={isMine ? senderObj.name : 'اضغط لنسخ الاسم إلى مربع الكتابة'}
                          className="font-bold hover:underline cursor-pointer transition-colors truncate text-right min-w-0"
                        >
                          <StyledMemberName
                            name={senderObj.name || pm.fromName}
                            nameThemeId={senderObj.nameThemeId}
                            nameFontId={senderObj.nameFontId}
                            nameFrameId={senderObj.nameFrameId}
                            fallbackColor={palette.nameColor}
                          />
                        </button>

                        <div
                          className="flex items-center gap-1 text-[10px] font-medium tabular-nums shrink-0"
                          style={{ color: palette.timeColor }}
                        >
                          <span>
                            {new Date(pm.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isMine &&
                            (pm.read ? (
                              <CheckCheck className="w-3 h-3 text-sky-300" />
                            ) : (
                              <Check className="w-3 h-3 opacity-80" />
                            ))}
                        </div>
                      </div>

                    {pm.replyTo && (
                      <div
                        className="mb-1.5 px-2.5 py-1 rounded text-xs"
                        style={{
                          backgroundColor: palette.replyBg,
                          color: palette.replyText,
                        }}
                      >
                        <div className="font-bold">{pm.replyTo.senderName}</div>
                        <div className="truncate max-w-[200px] opacity-90">
                          {formatSnippet(pm.replyTo.text)}
                        </div>
                      </div>
                    )}

                    {pm.type === 'image' && pm.mediaUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenLightbox(pm.mediaUrl!);
                        }}
                        className="block mb-1 cursor-pointer"
                      >
                        <img
                          src={pm.mediaUrl}
                          alt="صورة خاصة"
                          referrerPolicy="no-referrer"
                          className="max-w-[240px] max-h-[260px] rounded object-cover"
                        />
                      </button>
                    )}

                    {pm.type === 'video' && pm.mediaUrl && (
                      <video
                        src={pm.mediaUrl}
                        controls
                        playsInline
                        className="max-w-[260px] max-h-[240px] rounded mb-1 bg-black"
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}

                    {pm.type === 'audio' && pm.mediaUrl && (
                      <audio
                        src={pm.mediaUrl}
                        controls
                        className="max-w-[230px] h-9 my-0.5"
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}

                    {pm.text && pm.type !== 'audio' && (
                      <ColorfulWords
                        text={pm.text}
                        customTextColor={senderObj.customTextColor || pm.textColor}
                        defaultTextColor={palette.textColor}
                        isLightBubble={palette.isLight}
                        className={fontSizeClass}
                      />
                    )}
                  </div>

                  {pm.reactions && Object.keys(pm.reactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(pm.reactions).map(([emoji, userIds]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReactPrivateMessage(pm.id, emoji)}
                          className={`px-1.5 py-0.5 rounded-full bg-black/85 border text-xs flex items-center gap-1 cursor-pointer ${
                            userIds.includes(currentUser.id)
                              ? 'border-amber-300/70 text-white'
                              : 'border-white/15 text-neutral-300'
                          }`}
                        >
                          <span>
                            <Html5AnimatedEmoji char={emoji} size="sm" />
                          </span>
                          <span className="tabular-nums text-[10px]">{userIds.length}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {activeMsgActionsId === pm.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1.5 bg-[#121212]/95 backdrop-blur-md border border-amber-400/30 rounded-full px-2.5 py-1 flex items-center gap-1.5 z-10 shadow-xl"
                    >
                      {REACTION_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            onReactPrivateMessage(pm.id, em);
                            onSetActiveMsgActionsId(null);
                          }}
                          className="hover:scale-125 transition-transform px-0.5 cursor-pointer flex items-center"
                        >
                          <Html5AnimatedEmoji char={em} size="sm" />
                        </button>
                      ))}
                      <span className="w-px h-4 bg-neutral-700 mx-0.5" />
                      <button
                        type="button"
                        onClick={() => {
                          onReplyToMessage({
                            id: pm.id,
                            senderName: senderObj.name || pm.fromName,
                            text: formatSnippet(
                              pm.text,
                              pm.type === 'image'
                                ? 'صورة'
                                : pm.type === 'video'
                                  ? 'فيديو'
                                  : 'صوت'
                            ),
                          });
                          onSetActiveMsgActionsId(null);
                        }}
                        className="text-neutral-300 hover:text-white p-1 cursor-pointer"
                        title="رد"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePrivateMessage(pm.id);
                          onSetActiveMsgActionsId(null);
                        }}
                        className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={endRef} />
      </main>
    </>
  );
};
