import React, { useRef, useState } from 'react';
import { Camera, Plus, Sparkles, X } from 'lucide-react';
import {
  COMMENT_SETTING_LABELS,
  NOTIFICATION_LABELS,
  PRIVATE_CHAT_LABELS,
  type CommentSetting,
  type NotificationSetting,
  type PrivateChatSetting,
  type RankConfig,
  type UserProfile,
} from '../types';
import { uploadMediaFile } from '../utils/media';
import { NameThemeCustomizerModal } from './NameThemeCustomizerModal';
import { StyledMemberName } from './StyledMemberName';

interface ProfileSetupScreenProps {
  profile: UserProfile;
  ranks?: RankConfig[];
  onChange: (patch: Partial<UserProfile>) => void;
  onSaveAndEnterChat: () => void;
  onOpenProfileView: () => void;
  onUnsubscribe: () => void;
  isSaving?: boolean;
}

type ActiveModal =
  | null
  | 'birthDate'
  | 'gender'
  | 'comments'
  | 'privateChat'
  | 'notifications'
  | 'privacy'
  | 'unsubscribe';

export const ProfileSetupScreen: React.FC<ProfileSetupScreenProps> = ({
  profile,
  ranks = [],
  onChange,
  onSaveAndEnterChat,
  onOpenProfileView,
  onUnsubscribe,
  isSaving = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showThemeStudio, setShowThemeStudio] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingAvatar(true);
    try {
      const url = await uploadMediaFile(file);
      onChange({ avatarUrl: url });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل رفع الصورة');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveClick = () => {
    if (!profile.name.trim()) {
      setErrorMsg('يرجى كتابة اسمك أولاً قبل الحفظ');
      return;
    }
    setErrorMsg('');
    onSaveAndEnterChat();
  };

  return (
    <div className="min-h-screen w-full bg-black text-white flex flex-col items-center justify-start overflow-y-auto">
      <div className="w-full max-w-md px-5 pt-7 pb-10 flex flex-col">
        {/* Top Centered Avatar Circle (+) */}
        <div className="flex flex-col items-center mb-5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            aria-label="إضافة أو تغيير الصورة الشخصية"
            className="relative w-32 h-32 rounded-full bg-white text-black flex items-center justify-center overflow-hidden shadow-md hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            {profile.avatarUrl ? (
              <>
                <img
                  src={profile.avatarUrl}
                  alt={profile.name || 'الصورة الشخصية'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 right-1/2 translate-x-1/2 bg-black/75 text-white px-2.5 py-0.5 rounded-full text-[11px] flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  تغيير
                </span>
              </>
            ) : (
              <Plus className="w-8 h-8 stroke-[2.2]" />
            )}
            {uploadingAvatar && (
              <span className="absolute inset-0 bg-black/60 text-white text-xs flex items-center justify-center">
                جاري الرفع...
              </span>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleAvatarUpload}
            className="hidden"
          />
        </div>

        {errorMsg && (
          <div className="mb-3 px-3 py-2 rounded-md bg-red-950/70 border border-red-700/60 text-red-200 text-sm text-center">
            {errorMsg}
          </div>
        )}

        {/* Name Field: اسمك */}
        <div className="border-b border-[#666666] pb-2 pt-2">
          <input
            type="text"
            value={profile.name}
            onChange={(e) => {
              setErrorMsg('');
              onChange({ name: e.target.value });
            }}
            placeholder="اسمك"
            maxLength={40}
            className="w-full bg-transparent text-white placeholder:text-[#9a9a9a] text-right text-lg focus:outline-none py-1"
          />
        </div>

        {/* Status Field: الحالة */}
        <div className="border-b border-[#666666] pb-2 pt-5">
          <input
            type="text"
            value={profile.status}
            onChange={(e) => onChange({ status: e.target.value })}
            placeholder="الحالة"
            maxLength={100}
            className="w-full bg-transparent text-white placeholder:text-[#9a9a9a] text-right text-lg focus:outline-none py-1"
          />
        </div>

        {/* Name Themes, Font Shape, Frame & Text Color Studio */}
        <div className="pt-4">
          <button
            type="button"
            onClick={() => setShowThemeStudio(true)}
            className="w-full rounded-2xl bg-gradient-to-l from-amber-500/15 via-black to-amber-500/10 border border-amber-400/40 hover:border-amber-300 px-4 py-3 flex items-center justify-between gap-3 text-right cursor-pointer transition-all shadow-md"
          >
            <div className="flex flex-col items-start min-w-0 gap-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>سمات الاسم وشكل الخط ولون النص</span>
              </div>
              <div className="text-base truncate max-w-full">
                <StyledMemberName
                  name={profile.name.trim() || 'معاينة اسمك المميز'}
                  nameThemeId={profile.nameThemeId}
                  nameFontId={profile.nameFontId}
                  nameFrameId={profile.nameFrameId}
                />
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-black text-xs font-bold shrink-0">
              تخصيص
            </span>
          </button>
        </div>

        {/* Optional: Birth Date: تاريخ الميلاد */}
        <div className="pt-2">
          <div className="text-right text-sm text-[#e5e5e5] mb-1">(اختياري)</div>
          <button
            type="button"
            onClick={() => setActiveModal('birthDate')}
            className="w-full border-b border-[#666666] pb-3 pt-2 flex items-center justify-between text-right cursor-pointer min-h-[48px]"
          >
            <span className={`text-lg ${profile.birthDate ? 'text-white' : 'text-[#9a9a9a]'}`}>
              {profile.birthDate || 'تاريخ الميلاد'}
            </span>
            <span className="text-[#9a9a9a] text-xs pl-2">▼</span>
          </button>
        </div>

        {/* Optional: Gender: جنس */}
        <div className="pt-2">
          <div className="text-right text-sm text-[#e5e5e5] mb-1">(اختياري)</div>
          <button
            type="button"
            onClick={() => setActiveModal('gender')}
            className="w-full border-b border-[#666666] pb-3 pt-2 flex items-center justify-between text-right cursor-pointer min-h-[48px]"
          >
            <span className={`text-lg ${profile.gender ? 'text-white' : 'text-[#9a9a9a]'}`}>
              {profile.gender || 'جنس'}
            </span>
            <span className="text-[#9a9a9a] text-xs pl-2">▼</span>
          </button>
        </div>

        {/* Optional: Comments Setting: التعليقات */}
        <div className="pt-2">
          <div className="text-right text-sm text-[#e5e5e5] mb-1">(اختياري)</div>
          <button
            type="button"
            onClick={() => setActiveModal('comments')}
            className="w-full border-b border-[#666666] pb-3 pt-1 flex items-center justify-between text-right cursor-pointer min-h-[54px]"
          >
            <div className="flex flex-col items-start">
              <span className="text-xs text-[#9a9a9a] mb-0.5">التعليقات</span>
              <span className="text-lg text-white">
                {COMMENT_SETTING_LABELS[profile.commentSetting]}
              </span>
            </div>
            <span className="text-[#9a9a9a] text-xs pl-2">▼</span>
          </button>
        </div>

        {/* Private Chat Setting: محادثة خاصة */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setActiveModal('privateChat')}
            className="w-full border-b border-[#666666] pb-3 pt-2 flex items-center justify-between text-right cursor-pointer min-h-[54px]"
          >
            <div className="flex flex-col items-start">
              <span className="text-xs text-[#9a9a9a] mb-0.5">محادثة خاصة</span>
              <span className="text-lg text-white">
                {PRIVATE_CHAT_LABELS[profile.privateChatSetting]}
              </span>
            </div>
            <span className="text-[#9a9a9a] text-xs pl-2">▼</span>
          </button>
        </div>

        {/* Notification Setting: تلقي الاشعارات */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setActiveModal('notifications')}
            className="w-full border-b border-[#666666] pb-3 pt-2 flex items-center justify-between text-right cursor-pointer min-h-[54px]"
          >
            <div className="flex flex-col items-start">
              <span className="text-xs text-[#9a9a9a] mb-0.5">تلقي الاشعارات</span>
              <span className="text-lg text-white">
                {NOTIFICATION_LABELS[profile.notificationSetting]}
              </span>
            </div>
            <span className="text-[#9a9a9a] text-xs pl-2">▼</span>
          </button>
        </div>

        {/* Action Buttons matching Screenshot 3 */}
        <div className="mt-7 flex flex-col gap-4">
          <button
            type="button"
            onClick={onOpenProfileView}
            className="w-full h-12 rounded-full bg-[#737373] hover:bg-[#848484] text-white font-semibold text-base transition-colors cursor-pointer"
          >
            الصور/الملف الشخصي
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            disabled={isSaving}
            className="w-full h-12 rounded-full bg-white hover:bg-neutral-200 text-black font-semibold text-base transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        </div>

        {/* Footer Links matching Screenshot 3 */}
        <div className="mt-5 flex flex-col items-start gap-2.5 text-sm text-[#9a9a9a]">
          <button
            type="button"
            onClick={() => setActiveModal('privacy')}
            className="hover:text-white transition-colors cursor-pointer py-1"
          >
            سياسة الخصوصية
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('unsubscribe')}
            className="hover:text-red-400 transition-colors cursor-pointer py-1"
          >
            الغاء الاشتراك
          </button>
        </div>
      </div>

      {/* Selector & Info Modals */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-sm bg-[#181818] border border-neutral-700 rounded-2xl p-5 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">
                {activeModal === 'birthDate' && 'تاريخ الميلاد'}
                {activeModal === 'gender' && 'اختيار الجنس'}
                {activeModal === 'comments' && 'إعدادات التعليقات'}
                {activeModal === 'privateChat' && 'إعدادات المحادثة الخاصة'}
                {activeModal === 'notifications' && 'إعدادات تلقي الإشعارات'}
                {activeModal === 'privacy' && 'سياسة الخصوصية'}
                {activeModal === 'unsubscribe' && 'إلغاء الاشتراك'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-full hover:bg-neutral-800 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeModal === 'birthDate' && (
              <div className="space-y-4">
                <input
                  type="date"
                  value={profile.birthDate}
                  onChange={(e) => onChange({ birthDate: e.target.value })}
                  className="w-full bg-black border border-neutral-700 rounded-lg px-3 py-2.5 text-white text-right focus:outline-none focus:border-white"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ birthDate: '' });
                      setActiveModal(null);
                    }}
                    className="px-4 py-2 rounded-lg bg-neutral-800 text-neutral-300 text-sm cursor-pointer"
                  >
                    مسح
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-5 py-2 rounded-lg bg-white text-black font-semibold text-sm cursor-pointer"
                  >
                    تأكيد
                  </button>
                </div>
              </div>
            )}

            {activeModal === 'gender' && (
              <div className="flex flex-col gap-2">
                {['ذكر', 'أنثى', ''].map((option) => (
                  <button
                    key={option || 'none'}
                    type="button"
                    onClick={() => {
                      onChange({ gender: option });
                      setActiveModal(null);
                    }}
                    className={`w-full text-right px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                      profile.gender === option
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-black text-white border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    {option || 'غير محدد'}
                  </button>
                ))}
              </div>
            )}

            {activeModal === 'comments' && (
              <div className="flex flex-col gap-2">
                {(['all', 'members', 'none'] as CommentSetting[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange({ commentSetting: key });
                      setActiveModal(null);
                    }}
                    className={`w-full text-right px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                      profile.commentSetting === key
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-black text-white border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    {COMMENT_SETTING_LABELS[key]}
                  </button>
                ))}
              </div>
            )}

            {activeModal === 'privateChat' && (
              <div className="flex flex-col gap-2">
                {(['allow', 'deny'] as PrivateChatSetting[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange({ privateChatSetting: key });
                      setActiveModal(null);
                    }}
                    className={`w-full text-right px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                      profile.privateChatSetting === key
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-black text-white border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    {PRIVATE_CHAT_LABELS[key]}
                  </button>
                ))}
              </div>
            )}

            {activeModal === 'notifications' && (
              <div className="flex flex-col gap-2">
                {(['icon_only', 'sound_and_icon', 'none'] as NotificationSetting[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange({ notificationSetting: key });
                      setActiveModal(null);
                    }}
                    className={`w-full text-right px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                      profile.notificationSetting === key
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-black text-white border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    {NOTIFICATION_LABELS[key]}
                  </button>
                ))}
              </div>
            )}

            {activeModal === 'privacy' && (
              <div className="space-y-3 text-sm text-neutral-300 leading-relaxed">
                <p>
                  يتم حفظ بيانات ملفك الشخصي وصورك ورسائلك لتشغيل غرفة الدردشة الفورية فقط.
                </p>
                <p>
                  يمكنك التحكم في التعليقات والمحادثات الخاصة والإشعارات في أي وقت من خلال إعدادات
                  ملفك الشخصي أو إلغاء الاشتراك نهائياً.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="w-full mt-2 py-2.5 rounded-xl bg-white text-black font-semibold cursor-pointer"
                >
                  حسناً
                </button>
              </div>
            )}

            {activeModal === 'unsubscribe' && (
              <div className="space-y-4 text-sm text-neutral-300">
                <p>هل أنت متأكد من إلغاء الاشتراك وحذف ملفك الشخصي من غرفة الدردشة؟</p>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2 rounded-xl bg-neutral-800 text-white cursor-pointer"
                  >
                    تراجع
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      onUnsubscribe();
                    }}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
                  >
                    نعم، إلغاء الاشتراك
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <NameThemeCustomizerModal
        isOpen={showThemeStudio}
        onClose={() => setShowThemeStudio(false)}
        profile={profile}
        ranks={ranks}
        onChange={onChange}
      />
    </div>
  );
};
