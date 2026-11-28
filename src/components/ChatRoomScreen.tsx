import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Lock,
  MessageCircle,
  Mic,
  Palette,
  Pin,
  Reply,
  Settings,
  Shield,
  Square,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CUSTOM_ICONS } from '../constants/icons';
import {
  BUBBLE_COLOR_PRESETS,
  type ChatMessage,
  type ChatRoom,
  type PrivateMessage,
  type RankConfig,
  type UserProfile,
} from '../types';
import { uploadMediaFile } from '../utils/media';
import { extractYouTubeVideos } from '../utils/youtube';
import { ColorfulWords, getColorfulBubbleStyle } from './ColorfulBubbleText';
import { HTML5_ANIMATED_EMOTIONS, Html5AnimatedEmoji } from './Html5AnimatedEmoji';
import { ProfileSetupScreen } from './ProfileSetupScreen';
import { ProfileViewerScreen } from './ProfileViewerScreen';
import { RoomBackgroundLayer } from './RoomBackgroundLayer';

interface ChatRoomScreenProps {
  currentUser: UserProfile;
  users: UserProfile[];
  ranks: RankConfig[];
  rooms: ChatRoom[];
  activeRoom: ChatRoom;
  messages: ChatMessage[];
  privateMessages: PrivateMessage[];
  privateTargetUser: UserProfile | null;
  onSelectPrivateTarget: (user: UserProfile | null) => void;
  isRoomAudioMuted: boolean;
  onToggleRoomAudio: () => void;
  onSendMessage: (payload: {
    msgType: 'text' | 'image' | 'video' | 'audio';
    text: string;
    mediaUrl?: string;
    replyTo?: { id: string; senderName: string; text: string };
  }) => void;
  onReactMessage: (messageId: string, emoji: string) => void;
  onDeleteMessage: (messageId: string) => void;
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
  onSwitchRoom: (roomId: string, password?: string) => void;
  onUpdateCustomColor: (color: string) => void;
  onProfileChange: (patch: Partial<UserProfile>) => void;
  onAddMedia: (mediaType: 'photo' | 'video', url: string) => void;
  onDeleteMedia: (mediaType: 'photo' | 'video', mediaId: string) => void;
  onToggleStar: (targetUserId: string) => void;
  onAddComment: (targetUserId: string, text: string) => void;
  onDeleteComment: (targetUserId: string, commentId: string) => void;
  onUnsubscribe: () => void;
  onOpenAdminPanel: (tab?: 'users' | 'ranks' | 'room' | 'rooms' | 'bots' | 'logs', targetUserId?: string) => void;
  roomPasswordPrompt: { roomId: string; error?: string } | null;
  onDismissRoomPasswordPrompt: () => void;
  toastMessage: string;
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

export const ChatRoomScreen: React.FC<ChatRoomScreenProps> = ({
  currentUser,
  users,
  ranks,
  rooms,
  activeRoom,
  messages,
  privateMessages,
  privateTargetUser,
  onSelectPrivateTarget,
  isRoomAudioMuted,
  onToggleRoomAudio,
  onSendMessage,
  onReactMessage,
  onDeleteMessage,
  onSendPrivateMessage,
  onReactPrivateMessage,
  onDeletePrivateMessage,
  onSwitchRoom,
  onUpdateCustomColor,
  onProfileChange,
  onAddMedia,
  onDeleteMedia,
  onToggleStar,
  onAddComment,
  onDeleteComment,
  onUnsubscribe,
  onOpenAdminPanel,
  roomPasswordPrompt,
  onDismissRoomPasswordPrompt,
  toastMessage,
}) => {
  // In-room mode: 'public' (الروم العام) or 'private' (الدردشة الخاصة داخل الروم)
  const [roomChannel, setRoomChannel] = useState<'public' | 'private'>('public');

  // In-room Profile panel (integrated right inside the room)
  const [inRoomProfile, setInRoomProfile] = useState<{
    mode: 'view' | 'edit';
    userId: string;
  } | null>(null);

  const [text, setText] = useState('');
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'members' | 'rooms'>('members');
  const [replyTo, setReplyTo] = useState<{ id: string; senderName: string; text: string } | null>(
    null
  );
  const [activeMsgActionsId, setActiveMsgActionsId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [roomPasswordInput, setRoomPasswordInput] = useState('');

  // Voice Note Recording
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, privateMessages.length, activeRoom.id, roomChannel, privateTargetUser?.id]);

  useEffect(() => {
    const onResize = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const currentRank = ranks.find((r) => r.id === currentUser.rankId) || ranks[0];
  const onlineUsers = users.filter((u) => u.isOnline && !u.isBanned);
  const sortedOnlineUsers = [...onlineUsers].sort((a, b) => {
    const ra = ranks.find((r) => r.id === a.rankId)?.order || 1;
    const rb = ranks.find((r) => r.id === b.rankId)?.order || 1;
    return rb - ra;
  });

  const availablePrivateMembers = users.filter(
    (u) => u.id !== currentUser.id && !u.isBanned && u.privateChatSetting === 'allow'
  );

  const unreadPrivateCount = privateMessages.filter(
    (pm) => pm.toId === currentUser.id && !pm.read
  ).length;

  const activePrivateMsgs = privateTargetUser
    ? privateMessages.filter(
        (pm) =>
          (pm.fromId === currentUser.id && pm.toId === privateTargetUser.id) ||
          (pm.fromId === privateTargetUser.id && pm.toId === currentUser.id)
      )
    : [];

  const openPrivateInsideRoom = (target: UserProfile | null) => {
    onSelectPrivateTarget(target);
    setRoomChannel('private');
    setReplyTo(null);
    setActiveMsgActionsId(null);
  };

  const openProfileInsideRoom = (user: UserProfile, mode: 'view' | 'edit' = 'view') => {
    setInRoomProfile({ mode, userId: user.id });
    setShowProfileMenu(false);
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (roomChannel === 'private') {
      if (!privateTargetUser) return;
      onSendPrivateMessage(privateTargetUser.id, {
        msgType: 'text',
        text: text.trim(),
        replyTo: replyTo || undefined,
      });
    } else {
      onSendMessage({
        msgType: 'text',
        text: text.trim(),
        replyTo: replyTo || undefined,
      });
    }
    setText('');
    setReplyTo(null);
    setShowEmojiMenu(false);
  };

  const handleFileSend = async (
    e: React.ChangeEvent<HTMLInputElement>,
    msgType: 'image' | 'video'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(file);
      if (roomChannel === 'private') {
        if (!privateTargetUser) return;
        onSendPrivateMessage(privateTargetUser.id, {
          msgType,
          text: '',
          mediaUrl: url,
          replyTo: replyTo || undefined,
        });
      } else {
        onSendMessage({
          msgType,
          text: '',
          mediaUrl: url,
          replyTo: replyTo || undefined,
        });
      }
      setReplyTo(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'فشل رفع الملف');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleVoiceRecording = async () => {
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
          if (roomChannel === 'private' && privateTargetUser) {
            onSendPrivateMessage(privateTargetUser.id, {
              msgType: 'audio',
              text: 'رسالة صوتية',
              mediaUrl: url,
            });
          } else {
            onSendMessage({ msgType: 'audio', text: 'رسالة صوتية', mediaUrl: url });
          }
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

  const viewedProfileUser = inRoomProfile
    ? inRoomProfile.userId === currentUser.id
      ? currentUser
      : users.find((u) => u.id === inRoomProfile.userId) || currentUser
    : null;

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden relative select-none sm:select-text">
      {/* Room Background Artwork locked to full non-keyboard height so typing never shrinks it */}
      <RoomBackgroundLayer backgroundColor={activeRoom.backgroundColor || '#000000'} />

      {/* Top Bar: Left = Profile + Private Chat + Red Speaker below; Right = Unified neat pill dock (Members + Room + Admin) */}
      <header dir="ltr" className="px-3 pt-2.5 pb-2 flex items-start justify-between gap-2 shrink-0 z-30 relative">
        {/* Top-Left Exact Spot: الملف الشخصي + الدردشة الخاصة + Red Speaker below الملف الشخصي */}
        <div className="flex flex-col items-start gap-1.5 relative shrink-0">
          <div className="flex items-center gap-2.5">
            {/* 1. الملف الشخصي */}
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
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

            {/* 2. الدردشة الخاصة */}
            {activeRoom.allowPrivateChat && (
              <button
                type="button"
                onClick={() => {
                  if (roomChannel === 'private') {
                    setRoomChannel('public');
                  } else {
                    openPrivateInsideRoom(privateTargetUser);
                  }
                }}
                aria-label="الدردشة الخاصة"
                title="الدردشة الخاصة"
                className={`relative w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] ${
                  roomChannel === 'private' ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                <img
                  src={CUSTOM_ICONS.privateChat}
                  alt="الدردشة الخاصة"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-full"
                />
                {currentUser.notificationSetting !== 'none' && unreadPrivateCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
                    {unreadPrivateCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Red Speaker Icon directly below Profile icon */}
          <button
            type="button"
            onClick={onToggleRoomAudio}
            aria-label={isRoomAudioMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            title={isRoomAudioMuted ? 'الصوت مكتوم - اضغط للتشغيل' : 'الصوت مفعل - اضغط للكتم'}
            className="w-12 flex items-center justify-center py-0.5 cursor-pointer hover:scale-105 transition-transform"
          >
            {isRoomAudioMuted ? (
              <VolumeX className="w-5 h-5 text-red-500 stroke-[2.3] drop-shadow" />
            ) : (
              <Volume2 className="w-5 h-5 text-red-500 fill-red-500/20 stroke-[2.3] drop-shadow" />
            )}
          </button>

          {/* Quick In-Room Profile Menu */}
          {showProfileMenu && (
            <div
              dir="rtl"
              className="absolute top-12 left-0 w-56 bg-[#121212]/95 backdrop-blur-md border border-amber-400/35 rounded-xl shadow-2xl py-1.5 z-40"
            >
              <div className="px-3.5 py-2 border-b border-neutral-800 flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                  {currentUser.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
                  <div className="text-[11px] font-semibold" style={{ color: currentRank.badgeColor }}>
                    {currentRank.name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openProfileInsideRoom(currentUser, 'view')}
                className="w-full px-3.5 py-2.5 text-right text-xs font-semibold text-white hover:bg-neutral-800 flex items-center gap-2 cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>رؤية الملف والصور</span>
              </button>
              <button
                type="button"
                onClick={() => openProfileInsideRoom(currentUser, 'edit')}
                className="w-full px-3.5 py-2.5 text-right text-xs font-semibold text-white hover:bg-neutral-800 flex items-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>تعديل الملف الشخصي</span>
              </button>
              {activeRoom.allowPrivateChat && (
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    openPrivateInsideRoom(privateTargetUser);
                  }}
                  className="w-full px-3.5 py-2.5 text-right text-xs font-semibold text-sky-300 hover:bg-neutral-800 flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>الدردشة الخاصة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onOpenAdminPanel('users');
                }}
                className="w-full px-3.5 py-2.5 text-right text-xs font-semibold text-amber-300 hover:bg-neutral-800 flex items-center gap-2 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>قسم الإدارة</span>
              </button>
            </div>
          )}
        </div>

        {/* Top-Right: Symmetrical Unified Control Dock (Members + Room + Admin) */}
        <div
          dir="rtl"
          className="h-11 px-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/15 shadow-lg flex items-center gap-1 min-w-0"
        >
          <button
            type="button"
            onClick={() => {
              setDrawerTab('members');
              setShowDrawer(true);
            }}
            aria-label="المتواجدون"
            title="المتواجدون"
            className="h-8 px-2.5 rounded-full bg-white text-black hover:bg-neutral-200 flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0 transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">{onlineUsers.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerTab('rooms');
              setShowDrawer(true);
            }}
            title="تبديل الغرفة"
            className="h-8 px-2.5 rounded-full hover:bg-white/10 text-white flex items-center gap-1 text-xs font-bold cursor-pointer min-w-0 transition-colors"
          >
            {activeRoom.isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
            <span className="truncate max-w-[95px] sm:max-w-[140px]">{activeRoom.name}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdminPanel('users')}
            aria-label="قسم الإدارة"
            title="الإدارة"
            className="h-8 px-2.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-300 flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0 transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الإدارة</span>
          </button>
        </div>
      </header>

      {/* Slim In-Room Channel Strip when inside Private Chat */}
      {roomChannel === 'private' && (
        <div className="relative z-10 mx-3 mb-2 px-3 py-2 rounded-xl bg-black/85 backdrop-blur-sm border border-neutral-700 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto min-w-0">
            <span className="text-xs font-bold text-amber-300 shrink-0">الدردشة الخاصة:</span>
            {availablePrivateMembers.length === 0 ? (
              <span className="text-xs text-neutral-400">لا يوجد أعضاء متاحون</span>
            ) : (
              availablePrivateMembers.map((u) => {
                const isSelected = privateTargetUser?.id === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => openPrivateInsideRoom(u)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-white text-black'
                        : 'bg-neutral-900 text-neutral-200 hover:bg-neutral-800'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full overflow-hidden bg-white text-black flex items-center justify-center shrink-0">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                    </span>
                    <span className="truncate max-w-[90px]">{u.name}</span>
                  </button>
                );
              })
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setRoomChannel('public');
              setReplyTo(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-white text-black text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الروم العام</span>
          </button>
        </div>
      )}

      {/* Pinned Announcement in Public Room */}
      {roomChannel === 'public' && activeRoom.pinnedMessage && (
        <div className="relative z-10 mx-3 mb-2 px-3.5 py-2 rounded-lg bg-black/85 backdrop-blur-sm border border-neutral-700 flex items-center gap-2 text-xs text-neutral-100 shrink-0 shadow">
          <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{activeRoom.pinnedMessage}</span>
        </div>
      )}

      {/* Toast / Error Banner */}
      {(toastMessage || uploadError) && (
        <div className="relative z-10 mx-4 mb-2 px-3.5 py-2 rounded-lg bg-red-950/90 border border-red-700/80 text-red-100 text-xs text-center shrink-0 shadow">
          {uploadError || toastMessage}
        </div>
      )}

      {/* Chat Messages Feed (Strictly in front of background image via z-10) */}
      <main
        className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-5 py-2 space-y-3"
        onClick={() => {
          if (showProfileMenu) setShowProfileMenu(false);
          if (activeMsgActionsId) setActiveMsgActionsId(null);
        }}
      >
        {roomChannel === 'private' ? (
          !privateTargetUser ? (
            <div className="max-w-lg mx-auto pt-4 space-y-2.5">
              <div className="text-center">
                <span className="inline-block px-4 py-1.5 rounded-full bg-black/80 backdrop-blur-xs border border-white/15 text-sm font-bold text-white mb-2">
                  اختر عضواً لبدء الدردشة الخاصة داخل الروم
                </span>
              </div>
              {availablePrivateMembers.length === 0 ? (
                <div className="text-center py-8">
                  <span className="inline-block px-4 py-2 rounded-xl bg-black/80 border border-white/15 text-xs text-neutral-200">
                    لا يوجد أعضاء متاحون للدردشة الخاصة حالياً
                  </span>
                </div>
              ) : (
                availablePrivateMembers.map((u) => {
                  const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => openPrivateInsideRoom(u)}
                      className="w-full bg-[#161616] hover:bg-[#222222] rounded-xl p-3 flex items-center gap-3 text-right cursor-pointer transition-colors"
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
                        <p className="text-xs text-neutral-400 truncate mt-0.5">
                          {u.status || (u.isOnline ? 'متصل الآن' : 'غير متصل')}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : activePrivateMsgs.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <span className="px-4 py-2 rounded-xl bg-black/80 backdrop-blur-xs border border-white/15 text-xs text-white">
                ابدأ الدردشة الخاصة مع {privateTargetUser.name}
              </span>
            </div>
          ) : (
            activePrivateMsgs.map((pm) => {
              const isMine = pm.fromId === currentUser.id;
              const senderObj =
                users.find((u) => u.id === pm.fromId) ||
                (isMine ? currentUser : privateTargetUser);
              const senderRank =
                ranks.find((r) => r.id === (pm.senderRankId || senderObj.rankId)) || ranks[0];
              const baseColor = pm.bubbleColor || senderObj.customBubbleColor || senderRank.bubbleColor;

              return (
                <div
                  key={pm.id}
                  className={`flex items-start gap-2.5 ${isMine ? 'flex-row' : 'flex-row-reverse'}`}
                >
                  <button
                    type="button"
                    onClick={() => openProfileInsideRoom(senderObj, 'view')}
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
                        onClick={() => openProfileInsideRoom(senderObj, 'view')}
                        className="font-bold text-white hover:underline cursor-pointer"
                      >
                        {senderObj.name || pm.fromName}
                      </button>
                      <span className="text-neutral-500">·</span>
                      <span className="font-semibold" style={{ color: senderRank.badgeColor }}>
                        {pm.senderRankName || senderRank.name}
                      </span>
                    </div>

                    {/* Full Multi-Color Expanding Rectangle with Word-by-Word Color & Grow/Shrink */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMsgActionsId((prev) => (prev === pm.id ? null : pm.id));
                      }}
                      style={getColorfulBubbleStyle(baseColor)}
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
                                pm.type === 'image' ? 'صورة' : pm.type === 'video' ? 'فيديو' : 'صوت'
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
          )
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUser.id;
            const foundUser = users.find((u) => u.id === msg.senderId);
            const senderObj: UserProfile = foundUser || {
              id: msg.senderId,
              name: msg.senderName,
              status: '',
              avatarUrl: msg.senderAvatar,
              birthDate: '',
              gender: '',
              commentSetting: 'all',
              privateChatSetting: 'allow',
              notificationSetting: 'icon_only',
              rankId: msg.senderRankId,
              stars: 0,
              starredBy: [],
              photos: [],
              videos: [],
              comments: [],
              isOnline: false,
              isMuted: false,
              isBanned: false,
              createdAt: msg.createdAt,
              lastSeen: msg.createdAt,
            };
            const senderRank = ranks.find((r) => r.id === (foundUser?.rankId || msg.senderRankId)) || ranks[0];
            const canDeleteThis = isMine || currentRank.permissions.canDeleteMessages;
            const displayAvatar = foundUser?.avatarUrl || msg.senderAvatar;
            const displayName = foundUser?.name || msg.senderName;

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isMine ? 'flex-row' : 'flex-row-reverse'}`}
              >
                {/* Enlarged Proportional Visible Avatar */}
                <button
                  type="button"
                  onClick={() => openProfileInsideRoom(senderObj, 'view')}
                  aria-label={`ملف ${displayName}`}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0 border-2 border-amber-300/75 shadow-lg cursor-pointer hover:scale-105 transition-transform"
                >
                  {displayAvatar ? (
                    <img
                      src={displayAvatar}
                      alt={displayName}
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
                  {/* Sender Name & Rank Metadata with high-contrast pill backing */}
                  <div className="inline-flex items-center gap-1.5 mb-1 px-2.5 py-0.5 rounded-full bg-black/80 backdrop-blur-xs border border-white/15 text-xs shadow">
                    <button
                      type="button"
                      onClick={() => openProfileInsideRoom(senderObj, 'view')}
                      className="font-bold text-white hover:underline cursor-pointer"
                    >
                      {displayName}
                    </button>
                    <span className="text-neutral-500">·</span>
                    <span className="font-semibold" style={{ color: senderRank.badgeColor }}>
                      {senderRank.enabled ? senderRank.name : msg.senderRankName}
                    </span>
                  </div>

                  {/* Full Multi-Color Fitted Expanding Rectangle with Word-by-Word Color & Grow/Shrink */}
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMsgActionsId((prev) => (prev === msg.id ? null : msg.id));
                    }}
                    style={getColorfulBubbleStyle(msg.bubbleColor)}
                    className={`w-fit max-w-full rounded-lg px-3.5 py-2 shadow-md cursor-pointer colorful-bubble-bg ${
                      isMine ? 'animate-bubble-expand' : 'animate-bubble-expand-own'
                    }`}
                  >
                    {msg.replyTo && (
                      <div className="mb-1.5 px-2.5 py-1 rounded bg-black/35 text-xs text-white/90">
                        <div className="font-bold">{msg.replyTo.senderName}</div>
                        <div className="truncate max-w-[200px]">
                          {formatReplySnippet(msg.replyTo.text)}
                        </div>
                      </div>
                    )}

                    {msg.type === 'image' && msg.mediaUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxUrl(msg.mediaUrl!);
                        }}
                        className="block mb-1 cursor-pointer"
                      >
                        <img
                          src={msg.mediaUrl}
                          alt="صورة مرسلة"
                          referrerPolicy="no-referrer"
                          className="max-w-[240px] max-h-[260px] rounded object-cover"
                        />
                      </button>
                    )}

                    {msg.type === 'video' && msg.mediaUrl && (
                      <video
                        src={msg.mediaUrl}
                        controls
                        playsInline
                        className="max-w-[260px] max-h-[240px] rounded mb-1 bg-black"
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}

                    {msg.type === 'audio' && msg.mediaUrl && (
                      <audio
                        src={msg.mediaUrl}
                        controls
                        className="max-w-[230px] h-9 my-0.5"
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}

                    {msg.text && msg.type !== 'audio' && (
                      <ColorfulWords text={msg.text} className={fontSizeClass} />
                    )}

                    <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-white/80 tabular-nums">
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Reactions Row */}
                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReactMessage(msg.id, emoji)}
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

                  {/* Quick Action Bar on Tap */}
                  {activeMsgActionsId === msg.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1.5 bg-[#181818] border border-neutral-700 rounded-lg px-2 py-1 flex items-center gap-1.5 z-10"
                    >
                      {REACTION_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            onReactMessage(msg.id, em);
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
                            id: msg.id,
                            senderName: msg.senderName,
                            text: formatReplySnippet(
                              msg.text,
                              msg.type === 'image' ? 'صورة' : msg.type === 'video' ? 'فيديو' : 'صوت'
                            ),
                          });
                          setActiveMsgActionsId(null);
                        }}
                        className="text-neutral-300 hover:text-white p-1 cursor-pointer"
                        title="رد"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {canDeleteThis && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMessage(msg.id);
                            setActiveMsgActionsId(null);
                          }}
                          className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Reply Preview */}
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

      {/* Emoji (HTML5 Animated) + Custom Rectangle Color Picker Popover */}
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
                    currentUser.customBubbleColor === c ? 'border-white scale-110' : 'border-neutral-600'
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

      {/* Bottom Bar with compact legendary medallion icons so text input is wide */}
      <form
        onSubmit={handleSendText}
        dir="ltr"
        className="relative z-20 px-2.5 pb-3 pt-2 flex items-end gap-1.5 shrink-0 bg-black/80 backdrop-blur-sm border-t border-white/10"
      >
        <button
          type="submit"
          disabled={!text.trim() || uploading || (roomChannel === 'private' && !privateTargetUser)}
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
          onClick={() => videoInputRef.current?.click()}
          disabled={!activeRoom.allowVideos || uploading || (roomChannel === 'private' && !privateTargetUser)}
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
          onClick={() => photoInputRef.current?.click()}
          disabled={!activeRoom.allowPhotos || uploading || (roomChannel === 'private' && !privateTargetUser)}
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
          ref={photoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(e) => handleFileSend(e, 'image')}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={(e) => handleFileSend(e, 'video')}
          className="hidden"
        />

        <input
          type="text"
          dir="rtl"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 150)}
          disabled={roomChannel === 'private' && !privateTargetUser}
          placeholder={
            roomChannel === 'private'
              ? privateTargetUser
                ? `رسالة خاصة إلى ${privateTargetUser.name}`
                : 'اختر عضواً أولاً'
              : activeRoom.isLocked
                ? 'الروم مغلق'
                : currentUser.isMuted
                  ? 'أنت مكتوم حالياً'
                  : 'رسالة'
          }
          className="flex-1 bg-transparent border-b border-neutral-400 focus:border-white py-1.5 px-1 text-white placeholder:text-[#9a9a9a] text-base text-right focus:outline-none min-w-0"
        />
      </form>

      {/* In-Room Profile Panel (View or Edit Profile seamlessly inside the Room) */}
      {inRoomProfile && viewedProfileUser && (
        <div className="fixed inset-0 z-40 bg-black overflow-y-auto">
          {inRoomProfile.mode === 'view' ? (
            <ProfileViewerScreen
              viewedUser={viewedProfileUser}
              currentUser={currentUser}
              ranks={ranks}
              isOwnProfile={viewedProfileUser.id === currentUser.id}
              canStartPrivateChat={activeRoom.allowPrivateChat}
              onBack={() => setInRoomProfile(null)}
              onEditOwnProfile={() =>
                setInRoomProfile({ mode: 'edit', userId: currentUser.id })
              }
              onOpenPrivateChat={(u) => {
                setInRoomProfile(null);
                openPrivateInsideRoom(u.id === currentUser.id ? null : u);
              }}
              onAddMedia={onAddMedia}
              onDeleteMedia={onDeleteMedia}
              onToggleStar={onToggleStar}
              onAddComment={onAddComment}
              onDeleteComment={onDeleteComment}
              onOpenModerationForUser={(u) => {
                setInRoomProfile(null);
                onOpenAdminPanel('users', u.id);
              }}
            />
          ) : (
            <div className="h-full w-full overflow-y-auto bg-black">
              <div className="max-w-md mx-auto px-5 pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setInRoomProfile(null)}
                  className="px-3 py-2 rounded-lg hover:bg-neutral-900 text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>العودة للروم</span>
                </button>
              </div>
              <ProfileSetupScreen
                profile={currentUser}
                onChange={onProfileChange}
                onSaveAndEnterChat={() => setInRoomProfile(null)}
                onOpenProfileView={() =>
                  setInRoomProfile({ mode: 'view', userId: currentUser.id })
                }
                onUnsubscribe={() => {
                  setInRoomProfile(null);
                  onUnsubscribe();
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Members & Rooms Slide-Over Drawer */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex justify-end"
          onClick={() => setShowDrawer(false)}
        >
          <div
            className="w-full max-w-sm h-full bg-[#111111] border-r border-neutral-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerTab('members')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    drawerTab === 'members'
                      ? 'bg-white text-black'
                      : 'bg-neutral-900 text-neutral-300'
                  }`}
                >
                  المتواجدون ({onlineUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('rooms')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    drawerTab === 'rooms'
                      ? 'bg-white text-black'
                      : 'bg-neutral-900 text-neutral-300'
                  }`}
                >
                  الغرف ({rooms.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                className="p-1.5 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {drawerTab === 'members' ? (
                sortedOnlineUsers.map((u) => {
                  const uRank = ranks.find((r) => r.id === u.rankId) || ranks[0];
                  return (
                    <div
                      key={u.id}
                      className="w-full bg-[#1a1a1a] hover:bg-[#242424] rounded-xl p-2.5 flex items-center gap-2.5 text-right transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawer(false);
                          openProfileInsideRoom(u, 'view');
                        }}
                        className="flex-1 flex items-center gap-3 min-w-0 text-right cursor-pointer"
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
                              <span
                                className="text-xs font-semibold shrink-0"
                                style={{ color: uRank.badgeColor }}
                              >
                                {uRank.name}
                              </span>
                            )}
                          </div>
                          {u.status && (
                            <p className="text-xs text-neutral-400 truncate mt-0.5">{u.status}</p>
                          )}
                        </div>
                      </button>

                      {u.id !== currentUser.id &&
                        activeRoom.allowPrivateChat &&
                        u.privateChatSetting === 'allow' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDrawer(false);
                              openPrivateInsideRoom(u);
                            }}
                            aria-label={`محادثة خاصة مع ${u.name}`}
                            title="محادثة خاصة"
                            className="p-2 rounded-full bg-white text-black hover:bg-neutral-200 shrink-0 cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                    </div>
                  );
                })
              ) : (
                rooms.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setShowDrawer(false);
                      setRoomChannel('public');
                      onSwitchRoom(r.id);
                    }}
                    className={`w-full rounded-xl p-3.5 text-right border transition-colors cursor-pointer ${
                      r.id === activeRoom.id
                        ? 'bg-white text-black border-white'
                        : 'bg-[#1a1a1a] text-white border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{r.name}</span>
                      {r.hasPassword && <Lock className="w-4 h-4 opacity-75" />}
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        r.id === activeRoom.id ? 'text-neutral-700' : 'text-neutral-400'
                      }`}
                    >
                      {r.topic}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="p-3 border-t border-neutral-800 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDrawer(false);
                  onOpenAdminPanel('users');
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>الإدارة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDrawer(false);
                  openProfileInsideRoom(currentUser, 'edit');
                }}
                className="flex-1 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>ملفي</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room Password Prompt */}
      {roomPasswordPrompt && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={onDismissRoomPasswordPrompt}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              onSwitchRoom(roomPasswordPrompt.roomId, roomPasswordInput);
              setRoomPasswordInput('');
            }}
            className="w-full max-w-xs bg-[#181818] border border-neutral-700 rounded-2xl p-5 space-y-4 text-right"
          >
            <h3 className="text-base font-bold text-white">هذا الروم محمي بكلمة مرور</h3>
            <input
              type="password"
              value={roomPasswordInput}
              onChange={(e) => setRoomPasswordInput(e.target.value)}
              placeholder="أدخل كلمة مرور الروم"
              autoFocus
              className="w-full bg-black border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
            />
            {roomPasswordPrompt.error && (
              <p className="text-xs text-red-400">{roomPasswordPrompt.error}</p>
            )}
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={onDismissRoomPasswordPrompt}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-neutral-300 text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-white text-black font-bold text-xs cursor-pointer"
              >
                دخول
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox for Chat Photos */}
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
