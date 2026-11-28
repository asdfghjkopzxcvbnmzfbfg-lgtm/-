import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  MessageCircle,
  Mic,
  Palette,
  Reply,
  Send,
  Smile,
  Square,
  Trash2,
  User,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BUBBLE_COLOR_PRESETS,
  type ChatRoom,
  type PrivateMessage,
  type RankConfig,
  type UserProfile,
} from '../types';
import { CUSTOM_ICONS } from '../constants/icons';
import { uploadMediaFile } from '../utils/media';
import { extractYouTubeVideos } from '../utils/youtube';
import { ColorfulWords, getColorfulBubbleStyle } from './ColorfulBubbleText';
import { HTML5_ANIMATED_EMOTIONS, Html5AnimatedEmoji } from './Html5AnimatedEmoji';
import { RoomBackgroundLayer } from './RoomBackgroundLayer';

interface PrivateChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  targetUser: UserProfile | null;
  allUsers: UserProfile[];
  ranks: RankConfig[];
  activeRoom: ChatRoom;
  privateMessages: PrivateMessage[];
  isRoomAudioMuted: boolean;
  onToggleRoomAudio: () => void;
  onUpdateCustomColor: (color: string) => void;
  onSelectConversation: (user: UserProfile) => void;
  onSendPrivateMessage: (
    toId: string,
    payload: {
      msgType: 'text' | 'image' | 'video' | 'audio';
      text: string;
      mediaUrl?: string;
      replyTo?: { id: string; senderName: string; text: string };
    }
  ) => void;
  onReactPrivateMessage: (messageId: string, emoji: string) => void;
  onDeletePrivateMessage: (messageId: string) => void;
  onViewProfile: (user: UserProfile) => void;
}

const EXTRA_CHAT_EMOJIS = [
  '😀', '🤔', '💙', '💚', '💛', '👍', '🙏', '☕', '💃', '🕺', '🌟', '💐',
];

const REACTION_EMOJIS = ['❤️', '👏', '😂', '🔥', '⭐'];

function formatReplySnippet(rawText?: string, fallbackLabel = 'رسالة'): string {
  if (!rawText) return fallbackLabel;
  const { videos, cleanedText } = extractYouTubeVideos(rawText);
  if (videos.length > 0) {
    return cleanedText ? `🎬 ${cleanedText}` : '🎬 فيديو يوتيوب';
  }
  return rawText;
}

export const PrivateChatModal: React.FC<PrivateChatModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  targetUser,
  allUsers,
  ranks,
  activeRoom,
  privateMessages,
  isRoomAudioMuted,
  onToggleRoomAudio,
  onUpdateCustomColor,
  onSelectConversation,
  onSendPrivateMessage,
  onReactPrivateMessage,
  onDeletePrivateMessage,
  onViewProfile,
}) => {
  const [text, setText] = useState('');
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showPartnersDrawer, setShowPartnersDrawer] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; senderName: string; text: string } | null>(
    null
  );
  const [activeMsgActionsId, setActiveMsgActionsId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Voice Note Recording
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [privateMessages.length, targetUser?.id, isOpen]);

  useEffect(() => {
    const onResize = () => {
      endRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!isOpen) return null;

  // Existing conversation partners + available members
  const conversationPartnerIds = Array.from(
    new Set(
      privateMessages.map((pm) => (pm.fromId === currentUser.id ? pm.toId : pm.fromId))
    )
  );
  if (targetUser && !conversationPartnerIds.includes(targetUser.id)) {
    conversationPartnerIds.unshift(targetUser.id);
  }

  const availableMembers = allUsers.filter(
    (u) => u.id !== currentUser.id && !u.isBanned && u.privateChatSetting === 'allow'
  );

  const activeMsgs = targetUser
    ? privateMessages.filter(
        (pm) =>
          (pm.fromId === currentUser.id && pm.toId === targetUser.id) ||
          (pm.fromId === targetUser.id && pm.toId === currentUser.id)
      )
    : [];

  const targetRank = targetUser
    ? ranks.find((r) => r.id === targetUser.rankId) || ranks[0]
    : ranks[0];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUser || !text.trim()) return;
    onSendPrivateMessage(targetUser.id, {
      msgType: 'text',
      text: text.trim(),
      replyTo: replyTo || undefined,
    });
    setText('');
    setReplyTo(null);
    setShowEmojiMenu(false);
  };

  const handleMedia = async (
    e: React.ChangeEvent<HTMLInputElement>,
    msgType: 'image' | 'video'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !targetUser) return;
    setUploadError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(file);
      onSendPrivateMessage(targetUser.id, {
        msgType,
        text: '',
        mediaUrl: url,
        replyTo: replyTo || undefined,
      });
      setReplyTo(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'فشل رفع الملف');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleVoiceRecording = async () => {
    if (!targetUser) return;
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], 'voice-note.webm', { type: 'audio/webm' });
        setUploading(true);
        try {
          const url = await uploadMediaFile(file);
          onSendPrivateMessage(targetUser.id, {
            msgType: 'audio',
            text: 'رسالة صوتية',
            mediaUrl: url,
          });
        } catch (err) {
          setUploadError(err instanceof Error ? err.message : 'تعذر إرسال الصوت');
        } finally {
          setUploading(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setUploadError('يرجى السماح بالوصول للميكروفون لتسجيل رسالة صوتية');
    }
  };

  const fontSizeClass =
    activeRoom.fontSize === 'sm'
      ? 'text-xs'
      : activeRoom.fontSize === 'lg'
        ? 'text-base'
        : 'text-sm';

  return (
    <div className="fixed inset-0 h-[100dvh] z-50 flex flex-col overflow-hidden">
      {/* Room Background Artwork locked to full non-keyboard height */}
      <RoomBackgroundLayer backgroundColor={activeRoom.backgroundColor || '#000000'} />

      {/* Top Bar: Left = Profile + Private Chat + Red Speaker below; Right = Symmetrical Unified Pill Dock */}
      <header dir="ltr" className="relative z-30 px-3 pt-2.5 pb-2 flex items-start justify-between gap-2 shrink-0">
        {/* Top-Left Exact Spot: الملف الشخصي + الدردشة الخاصة + Red Speaker below */}
        <div className="flex flex-col items-start gap-1.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onViewProfile(targetUser || currentUser)}
              aria-label="الملف الشخصي"
              title="الملف الشخصي"
              className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center overflow-hidden hover:scale-105 active:scale-95 transition-transform cursor-pointer drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
            >
              <img
                src={CUSTOM_ICONS.profile}
                alt="الملف الشخصي"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>

            <button
              type="button"
              onClick={() => setShowPartnersDrawer(true)}
              aria-label="الدردشة الخاصة والمحادثات"
              title="الدردشة الخاصة والمحادثات"
              className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center overflow-hidden hover:scale-105 active:scale-95 transition-transform cursor-pointer ring-2 ring-amber-400 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
            >
              <img
                src={CUSTOM_ICONS.privateChat}
                alt="الدردشة الخاصة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-full"
              />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleRoomAudio}
            aria-label={isRoomAudioMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="w-12 flex items-center justify-center py-0.5 cursor-pointer hover:scale-105 transition-transform"
          >
            {isRoomAudioMuted ? (
              <VolumeX className="w-5 h-5 text-red-500 stroke-[2.3] drop-shadow" />
            ) : (
              <Volume2 className="w-5 h-5 text-red-500 fill-red-500/20 stroke-[2.3] drop-shadow" />
            )}
          </button>
        </div>

        {/* Top-Right: Symmetrical Unified Control Dock (Members + Partner + Back to Public Room) */}
        <div
          dir="rtl"
          className="h-11 px-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/15 shadow-lg flex items-center gap-1 min-w-0"
        >
          <button
            type="button"
            onClick={() => setShowPartnersDrawer(true)}
            aria-label="الأعضاء"
            title="الأعضاء"
            className="h-8 px-2.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0 transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
          </button>

          {targetUser && (
            <button
              type="button"
              onClick={() => onViewProfile(targetUser)}
              className="h-8 px-2.5 rounded-full hover:bg-white/10 text-right cursor-pointer min-w-0 flex items-center gap-1 transition-colors"
            >
              <span className="text-xs font-bold text-white truncate max-w-[95px]">
                {targetUser.name}
              </span>
              {targetRank.enabled && (
                <span className="text-[10px] font-semibold shrink-0 hidden sm:inline" style={{ color: targetRank.badgeColor }}>
                  {targetRank.name}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-2.5 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الروم العام</span>
          </button>
        </div>
      </header>

      {uploadError && (
        <div className="relative z-10 mx-4 mb-2 px-3.5 py-2 rounded-lg bg-red-950/90 border border-red-700/80 text-red-100 text-xs text-center shrink-0">
          {uploadError}
        </div>
      )}

      {/* Body: Either Conversation Feed (100% like Public Room) OR Member Picker if none selected */}
      {!targetUser ? (
        <main className="relative z-10 flex-1 overflow-y-auto px-4 py-4 max-w-2xl mx-auto w-full space-y-5">
          <div className="text-right bg-black/80 backdrop-blur-xs border border-white/15 rounded-xl p-3">
            <h2 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              <span>الدردشة الخاصة</span>
            </h2>
            <p className="text-xs text-neutral-300">
              اختر عضواً من المحادثات السابقة أو المتصلين لبدء الدردشة الخاصة
            </p>
          </div>

          {conversationPartnerIds.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-neutral-400">المحادثات الأخيرة</div>
              {conversationPartnerIds.map((pid) => {
                const partner = allUsers.find((u) => u.id === pid);
                if (!partner) return null;
                const pRank = ranks.find((r) => r.id === partner.rankId) || ranks[0];
                const unread = privateMessages.filter(
                  (pm) => pm.fromId === partner.id && pm.toId === currentUser.id && !pm.read
                ).length;
                return (
                  <button
                    key={partner.id}
                    type="button"
                    onClick={() => onSelectConversation(partner)}
                    className="w-full bg-[#161616] hover:bg-[#222222] rounded-xl p-3 flex items-center gap-3 text-right cursor-pointer transition-colors"
                  >
                    <div className="w-11 h-11 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                      {partner.avatarUrl ? (
                        <img
                          src={partner.avatarUrl}
                          alt={partner.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white truncate">
                          {partner.name}
                        </span>
                        {pRank.enabled && (
                          <span className="text-xs font-semibold" style={{ color: pRank.badgeColor }}>
                            {pRank.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {partner.isOnline ? 'متصل الآن' : 'غير متصل'}
                      </p>
                    </div>
                    {unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold text-neutral-400">
              الأعضاء المتاحون للدردشة الخاصة ({availableMembers.length})
            </div>
            {availableMembers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                لا يوجد أعضاء متاحون للدردشة الخاصة حالياً
              </p>
            ) : (
              availableMembers.map((u) => {
                const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onSelectConversation(u)}
                    className="w-full bg-[#141414] hover:bg-[#1f1f1f] rounded-xl p-3 flex items-center gap-3 text-right cursor-pointer transition-colors"
                  >
                    <div className="w-11 h-11 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white truncate">{u.name}</span>
                        {uRank.enabled && (
                          <span className="text-xs font-semibold" style={{ color: uRank.badgeColor }}>
                            {uRank.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-400 mt-0.5 truncate">
                        {u.status || (u.isOnline ? 'متصل الآن' : 'غير متصل')}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </main>
      ) : (
        <>
          {/* Private Messages Feed: 100% identical to Public Room Feed */}
          <main
            className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-5 py-2 space-y-3"
            onClick={() => {
              if (activeMsgActionsId) setActiveMsgActionsId(null);
            }}
          >
            {activeMsgs.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <span className="px-4 py-2 rounded-xl bg-black/80 backdrop-blur-xs border border-white/15 text-xs text-white">
                  ابدأ المحادثة الخاصة مع {targetUser.name}
                </span>
              </div>
            ) : (
              activeMsgs.map((pm) => {
                const isMine = pm.fromId === currentUser.id;
                const senderObj =
                  allUsers.find((u) => u.id === pm.fromId) ||
                  (isMine ? currentUser : targetUser);
                const senderRank =
                  ranks.find((r) => r.id === (pm.senderRankId || senderObj.rankId)) || ranks[0];
                const bubbleColor =
                  pm.bubbleColor || senderObj.customBubbleColor || senderRank.bubbleColor;

                return (
                  <div
                    key={pm.id}
                    className={`flex items-start gap-2.5 ${isMine ? 'flex-row' : 'flex-row-reverse'}`}
                  >
                    <button
                      type="button"
                      onClick={() => onViewProfile(senderObj)}
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0 border-2 border-amber-300/75 shadow-lg cursor-pointer hover:scale-105 transition-transform"
                    >
                      {senderObj.avatarUrl || pm.fromAvatar ? (
                        <img
                          src={senderObj.avatarUrl || pm.fromAvatar}
                          alt={pm.fromName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-7 h-7" />
                      )}
                    </button>

                    <div
                      className={`flex flex-col min-w-0 max-w-[calc(100%-70px)] sm:max-w-[74%] ${
                        isMine ? 'items-start' : 'items-end'
                      }`}
                    >
                      <div className="inline-flex items-center gap-1.5 mb-1 px-2.5 py-0.5 rounded-full bg-black/80 backdrop-blur-xs border border-white/15 text-xs shadow">
                        <button
                          type="button"
                          onClick={() => onViewProfile(senderObj)}
                          className="font-bold text-white hover:underline cursor-pointer"
                        >
                          {senderObj.name || pm.fromName}
                        </button>
                        <span className="text-neutral-500">·</span>
                        <span className="font-semibold" style={{ color: senderRank.badgeColor }}>
                          {pm.senderRankName || senderRank.name}
                        </span>
                      </div>

                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMsgActionsId((prev) => (prev === pm.id ? null : pm.id));
                        }}
                        style={getColorfulBubbleStyle(bubbleColor)}
                        className={`w-fit max-w-full rounded-lg px-3.5 py-2 shadow-md cursor-pointer colorful-bubble-bg ${
                          isMine ? 'animate-bubble-expand' : 'animate-bubble-expand-own'
                        }`}
                      >
                        {pm.replyTo && (
                          <div className="mb-1.5 px-2.5 py-1 rounded bg-black/35 text-xs text-white/90">
                            <div className="font-bold">{pm.replyTo.senderName}</div>
                            <div className="truncate max-w-[200px]">
                              {formatReplySnippet(pm.replyTo.text)}
                            </div>
                          </div>
                        )}

                        {pm.type === 'image' && pm.mediaUrl && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLightboxUrl(pm.mediaUrl!);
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
                          <ColorfulWords text={pm.text} className={fontSizeClass} />
                        )}

                        <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-white/80 tabular-nums">
                          <span>
                            {new Date(pm.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      {pm.reactions && Object.keys(pm.reactions).length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {Object.entries(pm.reactions).map(([emoji, userIds]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => onReactPrivateMessage(pm.id, emoji)}
                              className={`px-1.5 py-0.5 rounded bg-[#1d1d1d] border text-xs flex items-center gap-1 cursor-pointer ${
                                userIds.includes(currentUser.id)
                                  ? 'border-white/60 text-white'
                                  : 'border-neutral-800 text-neutral-300'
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
                          className="mt-1.5 bg-[#181818] border border-neutral-700 rounded-lg px-2 py-1 flex items-center gap-1.5 z-10"
                        >
                          {REACTION_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                onReactPrivateMessage(pm.id, em);
                                setActiveMsgActionsId(null);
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
                              setReplyTo({
                                id: pm.id,
                                senderName: senderObj.name || pm.fromName,
                                text: formatReplySnippet(
                                  pm.text,
                                  pm.type === 'image'
                                    ? 'صورة'
                                    : pm.type === 'video'
                                      ? 'فيديو'
                                      : 'صوت'
                                ),
                              });
                              setActiveMsgActionsId(null);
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
                              setActiveMsgActionsId(null);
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
                );
              })
            )}
            <div ref={endRef} />
          </main>

          {replyTo && (
            <div className="relative z-10 mx-3 mb-1 px-3 py-1.5 rounded-lg bg-black/90 border border-neutral-700 flex items-center justify-between text-xs shrink-0">
              <div className="min-w-0">
                <span className="text-neutral-400">رد على </span>
                <span className="font-bold text-white">{replyTo.senderName}: </span>
                <span className="text-neutral-300 truncate">{replyTo.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {showEmojiMenu && (
            <div className="relative z-20 mx-3 mb-2 bg-[#141414]/95 backdrop-blur-md border border-neutral-700 rounded-xl p-3 space-y-3 shrink-0 shadow-2xl">
              {activeRoom.allowEmojis && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-300">
                      إيموشنات HTML5 المتحركة
                    </span>
                  </div>
                  <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5 max-h-36 overflow-y-auto py-1">
                    {HTML5_ANIMATED_EMOTIONS.map((em) => (
                      <button
                        key={em.char}
                        type="button"
                        title={em.label}
                        aria-label={em.label}
                        onClick={() => setText((prev) => prev + em.char)}
                        className="h-9 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                      >
                        <Html5AnimatedEmoji char={em.char} size="md" />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-neutral-800/80">
                    {EXTRA_CHAT_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setText((prev) => prev + em)}
                        className="text-lg hover:scale-125 transition-transform cursor-pointer px-0.5"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Palette className="w-4 h-4 text-neutral-400 ml-1" />
                  <span className="text-xs text-neutral-400 ml-1">لون المستطيل:</span>
                  {BUBBLE_COLOR_PRESETS.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateCustomColor(c)}
                      className={`w-5 h-5 rounded-sm border cursor-pointer ${
                        currentUser.customBubbleColor === c
                          ? 'border-white scale-110'
                          : 'border-neutral-600'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => onUpdateCustomColor('')}
                    className="text-[11px] text-neutral-400 hover:text-white px-1 cursor-pointer"
                  >
                    رتبتي
                  </button>
                </div>

                {activeRoom.allowVoice && (
                  <button
                    type="button"
                    onClick={toggleVoiceRecording}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      isRecording
                        ? 'bg-red-600 text-white animate-pulse'
                        : 'bg-neutral-800 text-white hover:bg-neutral-700'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-white" />
                        <span>إيقاف وإرسال الصوت</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>رسالة صوتية</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact Bottom Bar with legendary medallions matching Public Room */}
          <form
            onSubmit={handleSend}
            dir="ltr"
            className="relative z-20 px-2.5 pb-3 pt-2 flex items-end gap-1.5 shrink-0 bg-black/80 backdrop-blur-sm border-t border-white/10"
          >
            <button
              type="submit"
              disabled={!text.trim() || uploading}
              aria-label="إرسال"
              title="إرسال"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform disabled:opacity-50 cursor-pointer shrink-0"
            >
              <img
                src={CUSTOM_ICONS.send}
                alt="إرسال"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>

            <button
              type="button"
              onClick={() => setShowEmojiMenu((v) => !v)}
              aria-label="ايموجي"
              title="ايموجي وألوان"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer shrink-0"
            >
              <img
                src={CUSTOM_ICONS.emoji}
                alt="ايموجي"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>

            <button
              type="button"
              onClick={() => videoRef.current?.click()}
              disabled={!activeRoom.allowVideos || uploading}
              aria-label="فيديو"
              title="فيديو"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform disabled:opacity-40 cursor-pointer shrink-0"
            >
              <img
                src={CUSTOM_ICONS.video}
                alt="فيديو"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>

            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              disabled={!activeRoom.allowPhotos || uploading}
              aria-label="الكاميرا"
              title="الكاميرا"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform disabled:opacity-40 cursor-pointer shrink-0"
            >
              <img
                src={CUSTOM_ICONS.camera}
                alt="الكاميرا"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>

            <input
              ref={photoRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => handleMedia(e, 'image')}
              className="hidden"
            />
            <input
              ref={videoRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) => handleMedia(e, 'video')}
              className="hidden"
            />

            <input
              type="text"
              dir="rtl"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={() => setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 150)}
              placeholder="رسالة خاصة"
              className="flex-1 bg-transparent border-b border-neutral-400 focus:border-white py-1.5 px-1 text-white placeholder:text-[#9a9a9a] text-base text-right focus:outline-none min-w-0"
            />
          </form>
        </>
      )}

      {/* Conversations & Members Slide-Over Drawer */}
      {showPartnersDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-end"
          onClick={() => setShowPartnersDrawer(false)}
        >
          <div
            className="w-full max-w-sm h-full bg-[#111111] border-r border-neutral-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-neutral-800 flex items-center justify-between">
              <span className="font-bold text-sm text-white">المحادثات والأعضاء</span>
              <button
                type="button"
                onClick={() => setShowPartnersDrawer(false)}
                className="p-1.5 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {availableMembers.length === 0 ? (
                <p className="text-xs text-neutral-500 text-center py-6">
                  لا يوجد أعضاء متاحون حالياً
                </p>
              ) : (
                availableMembers.map((u) => {
                  const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                  const isSelected = targetUser?.id === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        onSelectConversation(u);
                        setShowPartnersDrawer(false);
                      }}
                      className={`w-full rounded-xl p-2.5 flex items-center gap-3 text-right cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-white text-black'
                          : 'bg-[#1a1a1a] hover:bg-[#242424] text-white'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{u.name}</span>
                          {uRank.enabled && (
                            <span
                              className="text-xs font-semibold shrink-0"
                              style={{
                                color: isSelected ? '#000000' : uRank.badgeColor,
                              }}
                            >
                              {uRank.name}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs truncate ${
                            isSelected ? 'text-neutral-700' : 'text-neutral-400'
                          }`}
                        >
                          {u.isOnline ? 'متصل الآن' : 'غير متصل'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-neutral-800 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="عرض الصورة"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
