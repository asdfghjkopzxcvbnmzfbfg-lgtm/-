import React from 'react';
import {
  getNameFontPreset,
  getNameFramePreset,
  getNameThemePreset,
} from '../constants/nameThemes';

interface StyledMemberNameProps {
  name: string;
  nameThemeId?: string;
  nameFontId?: string;
  nameFrameId?: string;
  fallbackColor?: string;
  className?: string;
}

const EMOJI_SPLIT_RE = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;

export const StyledMemberName: React.FC<StyledMemberNameProps> = ({
  name,
  nameThemeId,
  nameFontId,
  nameFrameId,
  fallbackColor,
  className = '',
}) => {
  const theme = getNameThemePreset(nameThemeId);
  const font = getNameFontPreset(nameFontId);
  const frame = getNameFramePreset(nameFrameId);
  const isDefaultTheme = !nameThemeId || nameThemeId === 'classic';

  const badgeWrapperClass =
    frame.badgeStyle === 'gold'
      ? 'px-1.5 py-0.5 rounded-full bg-amber-500/12 border border-amber-400/45'
      : frame.badgeStyle === 'neon'
        ? 'px-1.5 py-0.5 rounded-full bg-cyan-500/12 border border-cyan-400/45'
        : frame.badgeStyle === 'royal'
          ? 'px-1.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/45'
          : frame.badgeStyle === 'ruby'
            ? 'px-1.5 py-0.5 rounded-full bg-rose-500/12 border border-rose-400/45'
            : frame.badgeStyle === 'emerald'
              ? 'px-1.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/45'
              : '';

  const themePillStyle: React.CSSProperties = theme.pillBg
    ? {
        backgroundColor: theme.pillBg,
        border: `1px solid ${theme.pillBorder || 'rgba(251, 191, 36, 0.5)'}`,
        padding: '1px 7px',
        borderRadius: '9999px',
      }
    : {};

  const parts = (name || '').split(EMOJI_SPLIT_RE).filter(Boolean);

  return (
    <span
      className={`inline-flex items-center gap-0.5 max-w-full ${badgeWrapperClass} ${className}`}
      style={{
        ...themePillStyle,
        fontFamily: font.fontFamily,
        fontWeight: font.fontWeight || '700',
        filter: theme.glowShadow ? `drop-shadow(${theme.glowShadow})` : undefined,
      }}
    >
      {frame.prefix && <span className="shrink-0 text-[0.95em]">{frame.prefix}</span>}

      <span className="truncate">
        {parts.map((part, idx) => {
          const isEmoji = /^\p{Extended_Pictographic}/u.test(part);
          if (isEmoji) {
            return (
              <span key={idx} className="inline-block">
                {part}
              </span>
            );
          }
          if (theme.gradient) {
            return (
              <span
                key={idx}
                className="name-theme-gradient"
                style={{ backgroundImage: theme.gradient }}
              >
                {part}
              </span>
            );
          }
          return (
            <span
              key={idx}
              style={{
                color: isDefaultTheme && fallbackColor ? fallbackColor : theme.solidColor || '#ffffff',
              }}
            >
              {part}
            </span>
          );
        })}
      </span>

      {frame.suffix && <span className="shrink-0 text-[0.95em]">{frame.suffix}</span>}
    </span>
  );
};
