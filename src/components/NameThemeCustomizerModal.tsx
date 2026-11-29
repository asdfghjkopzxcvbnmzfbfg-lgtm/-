import React, { useState } from 'react';
import { Coins, Lock, Palette, Sparkles, Type, User, X } from 'lucide-react';
import {
  NAME_FONT_PRESETS,
  NAME_FRAME_PRESETS,
  NAME_THEME_PRESETS,
  TEXT_COLOR_PRESETS,
} from '../constants/nameThemes';
import { INITIAL_USER_COINS, getItemPrice, isItemUnlocked } from '../constants/rewardsCatalog';
import { BUBBLE_COLOR_PRESETS, type RankConfig, type UserProfile } from '../types';
import { ColorfulWords, getBubblePalette, getColorfulBubbleStyle } from './ColorfulBubbleText';
import { StyledMemberName } from './StyledMemberName';

interface NameThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  ranks?: RankConfig[];
  onChange: (patch: Partial<UserProfile>) => void;
  onBuyItem?: (itemKey: string) => void;
  onOpenRewardsModal?: () => void;
}

type StudioTab = 'theme' | 'font' | 'frame' | 'textColor';

export const NameThemeCustomizerModal: React.FC<NameThemeCustomizerModalProps> = ({
  isOpen,
  onClose,
  profile,
  ranks = [],
  onChange,
  onBuyItem,
  onOpenRewardsModal,
}) => {
  const [tab, setTab] = useState<StudioTab>('theme');
  const [pendingBuy, setPendingBuy] = useState<{ key: string; label: string; price: number } | null>(
    null
  );

  if (!isOpen) return null;

  const currentRank = ranks.find((r) => r.id === profile.rankId) || ranks[0];
  const displayName = profile.name.trim() || 'اسمك المميز';
  const activeBubbleColor = profile.customBubbleColor || currentRank?.bubbleColor || '#262626';
  const previewPalette = getBubblePalette(activeBubbleColor);
  const userCoins = typeof profile.coins === 'number' ? profile.coins : INITIAL_USER_COINS;

  const handleSelectOrPrompt = (
    itemKey: string,
    label: string,
    applyPatch: Partial<UserProfile>
  ) => {
    if (isItemUnlocked(profile, itemKey)) {
      setPendingBuy(null);
      onChange(applyPatch);
      return;
    }
    setPendingBuy({ key: itemKey, label, price: getItemPrice(itemKey) });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] bg-[#0d0d0d] border border-amber-400/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-black/60 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                استوديو سمات الاسم والنص
              </h3>
              <p className="text-[11px] text-neutral-400 truncate">
                اختر شكل ولون اسمك وزخرفته ولون نص رسائلك
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onOpenRewardsModal) {
                  onClose();
                  onOpenRewardsModal();
                }
              }}
              className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/45 text-amber-200 text-xs font-extrabold flex items-center gap-1 tabular-nums cursor-pointer"
              title="رصيد الكوينزات"
            >
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>{userCoins}</span>
            </button>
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

        {/* Live Preview Banner */}
        <div className="px-4 py-3.5 bg-gradient-to-b from-amber-500/10 via-black/70 to-black border-b border-white/10 shrink-0">
          <div className="text-[11px] text-amber-300/80 font-semibold mb-2">معاينة مباشرة في الشات:</div>
          <div className="flex items-start gap-2.5">
            <div className="w-12 h-12 rounded-full bg-white text-black overflow-hidden flex items-center justify-center shrink-0 border-2 border-amber-300/75 shadow-lg">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-6 h-6" />
              )}
            </div>

            <div className="flex flex-col items-start min-w-0">
              <div
                style={getColorfulBubbleStyle(activeBubbleColor)}
                className="relative w-fit min-w-[190px] max-w-full rounded-md px-3 py-2"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-3 -right-[6px] w-0 h-0 border-y-[6px] border-y-transparent border-l-[7px]"
                  style={{ borderLeftColor: previewPalette.bg }}
                />

                <div className="flex items-center justify-between gap-4 mb-1 text-xs">
                  <StyledMemberName
                    name={displayName}
                    nameThemeId={profile.nameThemeId}
                    nameFontId={profile.nameFontId}
                    nameFrameId={profile.nameFrameId}
                    fallbackColor={previewPalette.nameColor}
                  />
                  <span
                    className="text-[10px] font-medium tabular-nums shrink-0"
                    style={{ color: previewPalette.timeColor }}
                  >
                    11:24 ص
                  </span>
                </div>

                <ColorfulWords
                  text="أهلاً بالجميع في الدردشة الملكية ✨"
                  customTextColor={profile.customTextColor}
                  defaultTextColor={previewPalette.textColor}
                  isLightBubble={previewPalette.isLight}
                  className="text-sm"
                />
              </div>
            </div>
          </div>

          {pendingBuy && (
            <div className="mt-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-amber-200 font-bold">{pendingBuy.label}</span>
                <span className="text-neutral-300 mr-1.5">· السعر {pendingBuy.price} كوينز 🪙</span>
              </div>
              {onBuyItem ? (
                <button
                  type="button"
                  disabled={userCoins < pendingBuy.price}
                  onClick={() => {
                    onBuyItem(pendingBuy.key);
                    setPendingBuy(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-extrabold shrink-0 cursor-pointer disabled:opacity-45"
                >
                  {userCoins >= pendingBuy.price ? 'شراء وتفعيل' : 'رصيد غير كافٍ'}
                </button>
              ) : (
                <span className="text-[11px] text-amber-300 shrink-0">
                  متاح للشراء من متجر الجوائز
                </span>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="px-3 py-2 border-b border-white/10 grid grid-cols-4 gap-1.5 bg-black/40 shrink-0">
          {[
            { id: 'theme' as StudioTab, label: 'لون السمة', icon: Sparkles },
            { id: 'font' as StudioTab, label: 'شكل الخط', icon: Type },
            { id: 'frame' as StudioTab, label: 'الزخرفة', icon: Sparkles },
            { id: 'textColor' as StudioTab, label: 'لون النص', icon: Palette },
          ].map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  active
                    ? 'bg-amber-400 text-black shadow'
                    : 'bg-white/5 hover:bg-white/10 text-neutral-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {tab === 'theme' && (
            <div className="grid grid-cols-2 gap-2">
              {NAME_THEME_PRESETS.map((t) => {
                const key = `theme:${t.id}`;
                const price = getItemPrice(key);
                const owned = isItemUnlocked(profile, key);
                const selected = (profile.nameThemeId || 'classic') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectOrPrompt(key, t.label, { nameThemeId: t.id })}
                    className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-1 ${
                      selected
                        ? 'bg-amber-500/15 border-amber-400 shadow-lg'
                        : 'bg-black/70 hover:bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] text-neutral-400 truncate">{t.label}</span>
                      {!owned ? (
                        <span className="text-[10px] font-bold text-amber-300 flex items-center gap-0.5 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          {price}🪙
                        </span>
                      ) : (
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                          style={{ background: t.gradient || t.previewColor }}
                        />
                      )}
                    </div>
                    <div className="text-sm truncate">
                      <StyledMemberName
                        name={displayName}
                        nameThemeId={t.id}
                        nameFontId={profile.nameFontId}
                        nameFrameId="none"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'font' && (
            <div className="grid grid-cols-2 gap-2">
              {NAME_FONT_PRESETS.map((f) => {
                const key = `font:${f.id}`;
                const price = getItemPrice(key);
                const owned = isItemUnlocked(profile, key);
                const selected = (profile.nameFontId || 'cairo') === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelectOrPrompt(key, f.label, { nameFontId: f.id })}
                    className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-1 ${
                      selected
                        ? 'bg-amber-500/15 border-amber-400 shadow-lg'
                        : 'bg-black/70 hover:bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] text-neutral-400 truncate">{f.label}</span>
                      {!owned && (
                        <span className="text-[10px] font-bold text-amber-300 flex items-center gap-0.5 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          {price}🪙
                        </span>
                      )}
                    </div>
                    <div className="text-base truncate">
                      <StyledMemberName
                        name={displayName}
                        nameThemeId={profile.nameThemeId}
                        nameFontId={f.id}
                        nameFrameId="none"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'frame' && (
            <div className="grid grid-cols-2 gap-2">
              {NAME_FRAME_PRESETS.map((fr) => {
                const key = `frame:${fr.id}`;
                const price = getItemPrice(key);
                const owned = isItemUnlocked(profile, key);
                const selected = (profile.nameFrameId || 'none') === fr.id;
                return (
                  <button
                    key={fr.id}
                    type="button"
                    onClick={() => handleSelectOrPrompt(key, fr.label, { nameFrameId: fr.id })}
                    className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col gap-1 ${
                      selected
                        ? 'bg-amber-500/15 border-amber-400 shadow-lg'
                        : 'bg-black/70 hover:bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] text-neutral-400 truncate">{fr.label}</span>
                      {!owned && (
                        <span className="text-[10px] font-bold text-amber-300 flex items-center gap-0.5 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          {price}🪙
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm truncate">
                      <StyledMemberName
                        name={displayName}
                        nameThemeId={profile.nameThemeId}
                        nameFontId={profile.nameFontId}
                        nameFrameId={fr.id}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'textColor' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-amber-300 mb-2">
                  لون وشكل نص الرسائل
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TEXT_COLOR_PRESETS.map((tc) => {
                    const key = `text:${tc.value}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(profile, key);
                    const selected = (profile.customTextColor || '') === tc.value;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() =>
                          handleSelectOrPrompt(key, tc.label, { customTextColor: tc.value })
                        }
                        className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 shadow-lg'
                            : 'bg-black/70 hover:bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-full shrink-0 border border-white/30"
                            style={{ background: tc.swatch }}
                          />
                          <span className="text-xs font-semibold text-white truncate">
                            {tc.label}
                          </span>
                        </div>
                        {!owned && (
                          <span className="text-[10px] font-bold text-amber-300 shrink-0">
                            {price}🪙
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-neutral-300">
                    لون خلفية مستطيل رسائلك
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange({ customBubbleColor: '' })}
                    className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                  >
                    استخدام لون رتبتي
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {BUBBLE_COLOR_PRESETS.map((c) => {
                    const key = `bubble:${c}`;
                    const price = getItemPrice(key);
                    const owned = isItemUnlocked(profile, key);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          handleSelectOrPrompt(key, `مستطيل ${c}`, { customBubbleColor: c })
                        }
                        className={`relative w-9 h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                          profile.customBubbleColor === c
                            ? 'border-amber-300 scale-110'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c }}
                        title={owned ? c : `${price} كوينز`}
                      >
                        {!owned && (
                          <Lock className="w-3 h-3 text-white drop-shadow absolute bottom-0.5 right-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/10 bg-black/70 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPendingBuy(null);
              onChange({
                nameThemeId: 'classic',
                nameFontId: 'cairo',
                nameFrameId: 'none',
                customTextColor: '',
                customBubbleColor: '',
              });
            }}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-neutral-300 cursor-pointer"
          >
            إعادة للافتراضي
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs sm:text-sm cursor-pointer transition-colors"
          >
            اعتماد الشكل
          </button>
        </div>
      </div>
    </div>
  );
};
