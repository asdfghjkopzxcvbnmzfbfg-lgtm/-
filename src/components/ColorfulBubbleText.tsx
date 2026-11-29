import React from 'react';
import { getTextColorPreset } from '../constants/nameThemes';
import { extractYouTubeVideos } from '../utils/youtube';
import {
  Html5AnimatedEmoji,
  isEmojiOnlyText,
  splitByHtml5Emotions,
} from './Html5AnimatedEmoji';
import { YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

export interface BubblePalette {
  bg: string;
  border: string;
  nameColor: string;
  textColor: string;
  timeColor: string;
  replyBg: string;
  replyText: string;
  isLight: boolean;
}

const BUBBLE_PALETTES: Record<string, BubblePalette> = {
  '#262626': {
    bg: '#262626',
    border: '#333333',
    nameColor: '#eab308',
    textColor: '#ffffff',
    timeColor: '#9ca3af',
    replyBg: 'rgba(255, 255, 255, 0.08)',
    replyText: '#e5e7eb',
    isLight: false,
  },
  '#117ea1': {
    bg: '#117ea1',
    border: '#168fb6',
    nameColor: '#ffffff',
    textColor: '#ffffff',
    timeColor: '#e0f2fe',
    replyBg: 'rgba(0, 0, 0, 0.18)',
    replyText: '#f0f9ff',
    isLight: false,
  },
  '#ededed': {
    bg: '#ededed',
    border: '#d4d4d4',
    nameColor: '#404040',
    textColor: '#171717',
    timeColor: '#525252',
    replyBg: 'rgba(0, 0, 0, 0.07)',
    replyText: '#262626',
    isLight: true,
  },
  '#e1eff6': {
    bg: '#e1eff6',
    border: '#c7dfec',
    nameColor: '#475569',
    textColor: '#0284c7',
    timeColor: '#475569',
    replyBg: 'rgba(2, 132, 199, 0.1)',
    replyText: '#0369a1',
    isLight: true,
  },
  '#f5d8dc': {
    bg: '#f5d8dc',
    border: '#eabfc6',
    nameColor: '#404040',
    textColor: '#c81e1e',
    timeColor: '#525252',
    replyBg: 'rgba(200, 30, 30, 0.09)',
    replyText: '#991b1b',
    isLight: true,
  },
};

export function isPresetBubbleColor(color?: string): boolean {
  if (!color) return false;
  return Boolean(BUBBLE_PALETTES[color.toLowerCase()]);
}

export function getBubblePalette(baseColor?: string): BubblePalette {
  const normalized = (baseColor || '').toLowerCase();
  return BUBBLE_PALETTES[normalized] || BUBBLE_PALETTES['#262626'];
}

export function getColorfulBubbleStyle(baseColor?: string): React.CSSProperties {
  const palette = getBubblePalette(baseColor);
  return {
    backgroundColor: palette.bg,
    border: `1px solid ${palette.border}`,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.28)',
  };
}

interface ColorfulWordsProps {
  text: string;
  customTextColor?: string;
  defaultTextColor?: string;
  isLightBubble?: boolean;
  className?: string;
}

export const ColorfulWords: React.FC<ColorfulWordsProps> = ({
  text,
  customTextColor,
  defaultTextColor,
  isLightBubble = false,
  className = '',
}) => {
  const { videos, cleanedText } = extractYouTubeVideos(text);
  const emojiOnly = cleanedText ? isEmojiOnlyText(cleanedText) : false;
  const segmentsByMention = cleanedText ? cleanedText.split(/(⟪[^⟪⟫]+⟫)/g) : [];
  const textPreset = getTextColorPreset(customTextColor);
  const isCustomSolid =
    typeof customTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(customTextColor);
  const isCustomGradient = Boolean(textPreset?.gradient);
  const resolvedDefaultColor = defaultTextColor || '#ffffff';

  return (
    <div className="space-y-1.5">
      {videos.length > 0 && (
        <div className="space-y-1.5">
          {videos.map((v) => (
            <YouTubeEmbedPlayer
              key={v.videoId}
              videoId={v.videoId}
              startSeconds={v.startSeconds}
            />
          ))}
        </div>
      )}

      {cleanedText && (
        <p className={`${className} whitespace-pre-wrap break-words leading-relaxed`}>
          {segmentsByMention.map((chunk, chunkIdx) => {
            if (!chunk) return null;

            const mentionMatch = chunk.match(/^⟪([^⟪⟫]+)⟫$/);
            if (mentionMatch) {
              const mentionName = mentionMatch[1].trim();
              if (!mentionName) return null;
              const nameParts = splitByHtml5Emotions(mentionName);
              return (
                <span
                  key={`mention-${chunkIdx}`}
                  className={`inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-md font-bold align-baseline ${
                    isLightBubble
                      ? 'bg-black/10 border border-black/15 text-neutral-900'
                      : 'bg-white/15 border border-white/25 text-amber-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-0.5">
                    {nameParts.map((seg, sIdx) =>
                      seg.kind === 'emotion' ? (
                        <Html5AnimatedEmoji
                          key={`m-${chunkIdx}-${sIdx}`}
                          char={seg.def.char}
                          size="sm"
                        />
                      ) : (
                        <span key={`m-${chunkIdx}-${sIdx}`}>{seg.value}</span>
                      )
                    )}
                  </span>
                </span>
              );
            }

            const tokens = chunk.split(/(\s+)/);
            return tokens.map((token, idx) => {
              if (!token) return null;
              if (/^\s+$/.test(token)) {
                return <span key={`${chunkIdx}-${idx}`}>{token}</span>;
              }
              const segments = splitByHtml5Emotions(token);
              return (
                <React.Fragment key={`${chunkIdx}-${idx}`}>
                  {segments.map((seg, sIdx) => {
                    if (seg.kind === 'emotion') {
                      return (
                        <Html5AnimatedEmoji
                          key={`${chunkIdx}-${idx}-${sIdx}`}
                          char={seg.def.char}
                          size={emojiOnly ? 'lg' : 'md'}
                        />
                      );
                    }
                    const color = isCustomSolid ? customTextColor : resolvedDefaultColor;
                    return (
                      <span
                        key={`${chunkIdx}-${idx}-${sIdx}`}
                        className={`font-bold ${
                          isCustomGradient ? 'name-theme-gradient' : ''
                        }`}
                        style={
                          isCustomGradient && textPreset?.gradient
                            ? {
                                backgroundImage: textPreset.gradient,
                                filter: textPreset.glowShadow
                                  ? `drop-shadow(${textPreset.glowShadow})`
                                  : undefined,
                              }
                            : {
                                color,
                                textShadow: isLightBubble
                                  ? undefined
                                  : '0 1px 2px rgba(0, 0, 0, 0.4)',
                              }
                        }
                      >
                        {seg.value}
                      </span>
                    );
                  })}
                </React.Fragment>
              );
            });
          })}
        </p>
      )}
    </div>
  );
};
