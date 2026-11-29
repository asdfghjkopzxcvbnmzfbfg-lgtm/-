import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Mic,
  Palette,
  Sparkles,
  Square,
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
import { HTML5_ANIMATED_EMOTIONS, Html5AnimatedEmoji } from './Html5AnimatedEmoji';
import { NameThemeCustomizerModal } from './NameThemeCustomizerModal';
import { PrivateChatView } from './PrivateChatView';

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
  onProfileChange: (patch: Partial<UserProfile>) => void;
  onBuyItem?: (itemKey: string) => void;
  onOpenRewardsModal?: () => void;
  onSelectConversation: (user: UserProfile | null) => void;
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
  onProfileChange,
  onBuyItem,
  onOpenRewardsModal,
  onSelectConversation,
  onSendPrivateMessage,
  onReactPrivateMessage,
  onDeletePrivateMessage,
  onViewProfile,
}) => {
  const [text, setText] = useState('');
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [showThemeStudio, setShowThemeStudio] = useState(false);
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
  const textInputRef = useRef<HTMLInputElement>(null);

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

  const unreadCount = privateMessages.filter(
    (pm) => pm.toId === currentUser.id && !pm.read
  ).length;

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

  const handleCopyNameToInput = (senderName: string) => {
    const cleanName = senderName.trim();
    if (!cleanName) return;
    const formatted = `⟪ ${cleanName} ⟫`;
    setText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${formatted} `;
      if (trimmed.includes(formatted)) return prev;
      return `${formatted} ${prev.trimStart()}`;
    });
    setReplyTo(null);
    setActiveMsgActionsId(null);
    setTimeout(() => textInputRef.current?.focus(), 30);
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

  return (
    <div className="fixed inset-0 h-[100dvh] z-50 flex flex-col overflow-hidden bg-[#0b0c10]">
      {/* Standalone Private Chat Top Bar matching the isolated full-screen layout */}
      <header
        dir="ltr"
        className="relative z-30 px-3 pt-2.5 pb-2 flex items-start justify-between gap-2 shrink-0 bg-[#0b0c10]"
      >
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
              onClick={onClose}
              aria-label="العودة للروم العام"
              title="الروم العام"
              className="h-11 px-3 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer hover:scale-105 active:scale-95 transition-transform"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الروم العام</span>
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

        <div dir="rtl" className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (targetUser) {
                onSelectConversation(null);
              } else {
                onClose();
              }
            }}
            className="h-11 px-3.5 rounded-full bg-[#1a1c24] hover:bg-[#252834] border border-amber-400/40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors"
          >
            <ArrowRight className="w-4 h-4 text-amber-300" />
            <span>{targetUser ? 'القائمة' : 'رجوع'}</span>
            {unreadCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {uploadError && (
        <div className="relative z-10 mx-4 mb-2 px-3.5 py-2 rounded-xl bg-red-950/90 border border-red-700/80 text-red-100 text-xs text-center shrink-0">
          {uploadError}
        </div>
      )}

      {/* Unified Clean Private Chat View */}
      <PrivateChatView
        currentUser={currentUser}
        targetUser={targetUser}
        allUsers={allUsers}
        ranks={ranks}
        activeRoom={activeRoom}
        privateMessages={privateMessages}
        activeMsgActionsId={activeMsgActionsId}
        onSetActiveMsgActionsId={setActiveMsgActionsId}
        onSelectPartner={(u) => {
          onSelectConversation(u);
          setReplyTo(null);
          setActiveMsgActionsId(null);
        }}
        onExitToPublicRoom={onClose}
        onViewProfile={onViewProfile}
        onReactPrivateMessage={onReactPrivateMessage}
        onDeletePrivateMessage={onDeletePrivateMessage}
        onReplyToMessage={(r) => setReplyTo(r)}
        onCopyNameToInput={handleCopyNameToInput}
        onOpenLightbox={(url) => setLightboxUrl(url)}
        endRef={endRef}
      />

      {targetUser && replyTo && (
        <div className="relative z-10 mx-3 mb-1 px-3 py-1.5 rounded-xl bg-black/90 border border-amber-400/30 flex items-center justify-between text-xs shrink-0">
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

      {targetUser && showEmojiMenu && (
        <div className="relative z-20 mx-3 mb-2 bg-[#141414]/95 backdrop-blur-md border border-amber-400/30 rounded-2xl p-3 space-y-3 shrink-0 shadow-2xl">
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

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowEmojiMenu(false);
                  setShowThemeStudio(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>سمات الاسم والنص</span>
              </button>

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
        </div>
      )}

      {/* Bottom Composer shown only when inside an active conversation */}
      {targetUser &&
      (!activeRoom.allowPrivateChat ||
        targetUser.privateChatSetting === 'deny' ||
        currentUser.privateChatSetting === 'deny') ? (
        <div
          dir="rtl"
          className="relative z-20 px-4 py-3 flex items-center justify-center gap-2 shrink-0 bg-[#121318]/95 backdrop-blur-sm border-t border-amber-400/25 text-xs sm:text-sm font-semibold text-neutral-300"
        >
          <Ban className="w-4 h-4 text-red-400 shrink-0" />
          <span>
            {!activeRoom.allowPrivateChat
              ? 'تم إغلاق الخاص من إدارة التطبيق'
              : targetUser.privateChatSetting === 'deny'
                ? `${targetUser.name} أغلق استقبال الرسائل الخاصة`
                : 'قمت بإغلاق الخاص من إعدادات ملفك'}
          </span>
        </div>
      ) : (
        targetUser && (
          <form
            onSubmit={handleSend}
            dir="ltr"
            className="relative z-20 px-2.5 pb-3 pt-2 flex items-end gap-1.5 shrink-0 bg-[#0b0c10] border-t border-white/10"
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
            ref={textInputRef}
            type="text"
            dir="rtl"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 150)}
            placeholder={`رسالة خاصة إلى ${targetUser.name}`}
            className="flex-1 bg-transparent border-b border-neutral-400 focus:border-amber-300 py-1.5 px-1 text-white placeholder:text-[#9a9a9a] text-base text-right focus:outline-none min-w-0"
          />
        </form>
        )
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
      <NameThemeCustomizerModal
        isOpen={showThemeStudio}
        onClose={() => setShowThemeStudio(false)}
        profile={currentUser}
        ranks={ranks}
        onChange={onProfileChange}
        onBuyItem={onBuyItem}
        onOpenRewardsModal={onOpenRewardsModal}
      />
    </div>
  );
};
