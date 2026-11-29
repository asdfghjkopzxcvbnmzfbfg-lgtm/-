import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  MessageCircle,
  Pencil,
  Send,
  Star,
  Trash2,
  User,
  X,
  Shield,
} from 'lucide-react';
import { type RankConfig, type UserProfile } from '../types';
import { uploadMediaFile } from '../utils/media';
import { StyledMemberName } from './StyledMemberName';

interface ProfileViewerScreenProps {
  viewedUser: UserProfile;
  currentUser: UserProfile;
  ranks: RankConfig[];
  isOwnProfile: boolean;
  canStartPrivateChat: boolean;
  onBack: () => void;
  onEditOwnProfile: () => void;
  onOpenPrivateChat: (user: UserProfile) => void;
  onAddMedia: (mediaType: 'photo' | 'video', url: string) => void;
  onDeleteMedia: (mediaType: 'photo' | 'video', mediaId: string) => void;
  onToggleStar: (targetUserId: string) => void;
  onAddComment: (targetUserId: string, text: string) => void;
  onDeleteComment: (targetUserId: string, commentId: string) => void;
  onOpenModerationForUser?: (user: UserProfile) => void;
}

export const ProfileViewerScreen: React.FC<ProfileViewerScreenProps> = ({
  viewedUser,
  currentUser,
  ranks,
  isOwnProfile,
  canStartPrivateChat,
  onBack,
  onEditOwnProfile,
  onOpenPrivateChat,
  onAddMedia,
  onDeleteMedia,
  onToggleStar,
  onAddComment,
  onDeleteComment,
  onOpenModerationForUser,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [commentText, setCommentText] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [lightboxMedia, setLightboxMedia] = useState<{ type: 'photo' | 'video'; url: string } | null>(
    null
  );

  const userRank = ranks.find((r) => r.id === viewedUser.rankId) || ranks[0];
  const currentRank = ranks.find((r) => r.id === currentUser.rankId) || ranks[0];
  const hasStarred = viewedUser.starredBy.includes(currentUser.id);

  const canComment =
    isOwnProfile ||
    viewedUser.commentSetting === 'all' ||
    (viewedUser.commentSetting === 'members' && currentUser.rankId !== 'member');

  const canModerate =
    !isOwnProfile &&
    (currentRank.permissions.canKick ||
      currentRank.permissions.canMute ||
      currentRank.permissions.canBan ||
      currentRank.permissions.canManageRanks);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingPhoto(true);
    try {
      const url = await uploadMediaFile(file);
      onAddMedia('photo', url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingVideo(true);
    try {
      const url = await uploadMediaFile(file);
      onAddMedia('video', url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع الفيديو');
    } finally {
      setUploadingVideo(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(viewedUser.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="min-h-screen w-full bg-black text-white flex flex-col items-center overflow-y-auto">
      <div className="w-full max-w-2xl px-4 sm:px-6 pt-4 pb-12 flex flex-col">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 rounded-lg hover:bg-neutral-900 text-white flex items-center gap-2 text-sm font-medium cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
            <span>رجوع</span>
          </button>

          <div className="flex items-center gap-2">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={onEditOwnProfile}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>تعديل الملف</span>
              </button>
            ) : (
              <>
                {canStartPrivateChat && viewedUser.privateChatSetting === 'allow' && (
                  <button
                    type="button"
                    onClick={() => onOpenPrivateChat(viewedUser)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>محادثة خاصة</span>
                  </button>
                )}
                {canModerate && onOpenModerationForUser && (
                  <button
                    type="button"
                    onClick={() => onOpenModerationForUser(viewedUser)}
                    className="min-h-[40px] px-3 py-1.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-amber-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>إجراء إداري</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Enlarged Proportional Profile Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <button
            type="button"
            onClick={() =>
              viewedUser.avatarUrl && setLightboxMedia({ type: 'photo', url: viewedUser.avatarUrl })
            }
            className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-white text-black overflow-hidden flex items-center justify-center border-2 border-white/25 shadow-lg mb-3 cursor-pointer"
          >
            {viewedUser.avatarUrl ? (
              <img
                src={viewedUser.avatarUrl}
                alt={viewedUser.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-16 h-16 stroke-[1.8]" />
            )}
          </button>

          <h1 className="text-xl sm:text-2xl font-bold text-white">
            <StyledMemberName
              name={viewedUser.name || 'مستخدم'}
              nameThemeId={viewedUser.nameThemeId}
              nameFontId={viewedUser.nameFontId}
              nameFrameId={viewedUser.nameFrameId}
            />
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-1 text-sm">
            {userRank.enabled && (
              <span className="font-semibold" style={{ color: userRank.badgeColor }}>
                {userRank.name}
              </span>
            )}
            {viewedUser.gender && (
              <>
                <span className="text-neutral-600">·</span>
                <span className="text-neutral-300">{viewedUser.gender}</span>
              </>
            )}
            {viewedUser.birthDate && (
              <>
                <span className="text-neutral-600">·</span>
                <span className="text-neutral-400 tabular-nums">{viewedUser.birthDate}</span>
              </>
            )}
          </div>

          {viewedUser.status && (
            <p className="mt-1.5 text-sm text-neutral-300 max-w-md">{viewedUser.status}</p>
          )}
        </div>

        {/* Star & Private Chat Pills on Left Side (exact same size) */}
        <div className="flex justify-end items-center gap-2 mb-4" dir="ltr">
          {canStartPrivateChat && (isOwnProfile || viewedUser.privateChatSetting === 'allow') && (
            <button
              type="button"
              onClick={() => onOpenPrivateChat(viewedUser)}
              aria-label="دردشة خاصة"
              title="دردشة خاصة"
              className="bg-white text-black rounded-[4px] px-2.5 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm hover:bg-neutral-100 active:scale-95 transition-transform cursor-pointer"
            >
              <MessageCircle
                className="w-4 h-4 text-sky-600 fill-sky-100"
                aria-hidden="true"
              />
              <span>خاص</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleStar(viewedUser.id)}
            aria-label="تقييم بنجمة"
            className={`bg-white text-black rounded-[4px] px-2.5 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm hover:bg-neutral-100 active:scale-95 transition-transform cursor-pointer ${
              hasStarred ? 'ring-2 ring-yellow-400' : ''
            }`}
          >
            <Star
              className="w-4 h-4 text-yellow-400 fill-yellow-400"
              aria-hidden="true"
            />
            <span className="tabular-nums">{viewedUser.stars || 0}</span>
          </button>
        </div>

        {uploadError && (
          <div className="mb-4 px-3 py-2 rounded-md bg-red-950/70 border border-red-700 text-red-200 text-sm text-center">
            {uploadError}
          </div>
        )}

        {/* Photos Card: الصور (exact Screenshot 4 styling) */}
        <section className="bg-[#212121] rounded-md p-4 mb-5">
          <div className="w-full bg-[#707070] text-white py-2 text-center text-base font-medium rounded-xs mb-4">
            الصور
          </div>

          {isOwnProfile && (
            <div className="flex justify-start mb-3">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="bg-white hover:bg-neutral-200 text-black px-5 py-2.5 text-sm font-medium rounded-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {uploadingPhoto ? 'جاري الرفع...' : 'اضافة'}
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>
          )}

          {viewedUser.photos.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
              {viewedUser.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative group aspect-square bg-black rounded-md overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxMedia({ type: 'photo', url: photo.url })}
                    className="w-full h-full cursor-pointer"
                  >
                    <img
                      src={photo.url}
                      alt="صورة في الملف الشخصي"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => onDeleteMedia('photo', photo.id)}
                      aria-label="حذف الصورة"
                      className="absolute top-1.5 left-1.5 p-1.5 rounded-full bg-black/75 text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            !isOwnProfile && (
              <p className="text-center text-xs text-neutral-400 py-2">لا توجد صور مضافة بعد</p>
            )
          )}
        </section>

        {/* Videos Card: Videos (exact Screenshot 4 styling) */}
        <section className="bg-[#212121] rounded-md p-4 mb-6">
          <div className="w-full bg-[#707070] text-white py-2 text-center text-base font-medium rounded-xs mb-4">
            Videos
          </div>

          {isOwnProfile && (
            <div className="flex justify-start mb-3">
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={uploadingVideo}
                className="bg-white hover:bg-neutral-200 text-black px-5 py-2.5 text-sm font-medium rounded-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {uploadingVideo ? 'جاري الرفع...' : 'اضافة'}
              </button>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleVideoUpload}
                className="hidden"
              />
            </div>
          )}

          {viewedUser.videos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
              {viewedUser.videos.map((vid) => (
                <div key={vid.id} className="relative bg-black rounded-md overflow-hidden">
                  <video
                    src={vid.url}
                    controls
                    playsInline
                    className="w-full max-h-56 object-contain bg-black"
                  />
                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => onDeleteMedia('video', vid.id)}
                      aria-label="حذف الفيديو"
                      className="absolute top-2 left-2 p-1.5 rounded-full bg-black/75 text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            !isOwnProfile && (
              <p className="text-center text-xs text-neutral-400 py-2">لا توجد فيديوهات مضافة بعد</p>
            )
          )}
        </section>

        {/* Public Comments Section: تعليقات الجمهور / انت */}
        <section className="pt-2 text-right">
          <h2 className="text-lg font-bold text-white mb-3">تعليقات الجمهور</h2>
          <div className="text-base font-semibold text-white mb-3">انت</div>

          {canComment ? (
            <form onSubmit={handleSubmitComment} className="flex items-center gap-2 mb-5">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="اكتب تعليقاً..."
                maxLength={300}
                className="flex-1 bg-[#141414] border-b border-neutral-600 focus:border-white px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none rounded-t-md"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="min-h-[42px] px-4 rounded-md bg-white text-black font-semibold text-sm flex items-center gap-1.5 hover:bg-neutral-200 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </form>
          ) : (
            <p className="text-xs text-neutral-500 mb-4">
              التعليقات مقيدة حسب إعدادات خصوصية صاحب الملف الشخصي.
            </p>
          )}

          <div className="space-y-3">
            {viewedUser.comments.length === 0 ? (
              <p className="text-xs text-neutral-500">لا توجد تعليقات حتى الآن</p>
            ) : (
              viewedUser.comments.map((comment) => {
                const canDeleteThis =
                  isOwnProfile ||
                  comment.authorId === currentUser.id ||
                  currentRank.permissions.canDeleteMessages;
                return (
                  <div
                    key={comment.id}
                    className="bg-[#161616] rounded-lg px-3.5 py-2.5 flex items-start gap-3"
                  >
                    <div className="w-10 h-10 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0">
                      {comment.authorAvatar ? (
                        <img
                          src={comment.authorAvatar}
                          alt={comment.authorName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {comment.authorName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-neutral-500 tabular-nums">
                            {new Date(comment.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {canDeleteThis && (
                            <button
                              type="button"
                              onClick={() => onDeleteComment(viewedUser.id, comment.id)}
                              aria-label="حذف التعليق"
                              className="text-neutral-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-neutral-200 mt-0.5 break-words">{comment.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Lightbox Viewer */}
      {lightboxMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxMedia(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-neutral-800 text-white hover:bg-neutral-700 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          {lightboxMedia.type === 'photo' ? (
            <img
              src={lightboxMedia.url}
              alt="عرض مكبر"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[88vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <video
              src={lightboxMedia.url}
              controls
              autoPlay
              className="max-w-full max-h-[88vh] rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}
    </div>
  );
};
