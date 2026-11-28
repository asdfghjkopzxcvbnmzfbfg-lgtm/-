import React from 'react';
import { extractYouTubeVideos } from '../utils/youtube';
import {
  Html5AnimatedEmoji,
  isEmojiOnlyText,
  splitByHtml5Emotions,
} from './Html5AnimatedEmoji';
import { YouTubeEmbedPlayer } from './YouTubeEmbedPlayer';

const WORD_COLORS = [
  '#ffffff',
  '#fef08a', // luminous gold
  '#a5f3fc', // bright cyan
  '#fbcfe8', // soft rose
  '#bbf7d0', // mint green
  '#fed7aa', // warm peach
  '#e9d5ff', // light lavender
];

export function getColorfulBubbleStyle(baseColor?: string): React.CSSProperties {
  const anchor =
    baseColor && baseColor !== '#ffffff' && baseColor !== '#262626'
      ? baseColor
      : '#5b21b6';

  return {
    backgroundImage: `linear-gradient(125deg, ${anchor} 0%, #9d174d 26%, #1e40af 52%, #0f766e 78%, #92400e 100%)`,
    border: '1px solid rgba(255, 255, 255, 0.35)',
    boxShadow: '0 4px 18px rgba(0, 0, 0, 0.72)',
  };
}

interface ColorfulWordsProps {
  text: string;
  className?: string;
}

export const ColorfulWords: React.FC<ColorfulWordsProps> = ({ text, className = '' }) => {
  const { videos, cleanedText } = extractYouTubeVideos(text);
  const emojiOnly = cleanedText ? isEmojiOnlyText(cleanedText) : false;
  const tokens = cleanedText ? cleanedText.split(/(\s+)/) : [];
  let wordIndex = 0;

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
          {tokens.map((token, idx) => {
            if (!token) return null;
            if (/^\s+$/.test(token)) {
              return <span key={idx}>{token}</span>;
            }
            const segments = splitByHtml5Emotions(token);
            return (
              <React.Fragment key={idx}>
                {segments.map((seg, sIdx) => {
                  if (seg.kind === 'emotion') {
                    return (
                      <Html5AnimatedEmoji
                        key={`${idx}-${sIdx}`}
                        char={seg.def.char}
                        size={emojiOnly ? 'lg' : 'md'}
                      />
                    );
                  }
                  const currentWordIndex = wordIndex++;
                  const color = WORD_COLORS[currentWordIndex % WORD_COLORS.length];
                  const delayMs = Math.min(currentWordIndex * 45, 420);
                  return (
                    <span
                      key={`${idx}-${sIdx}`}
                      className="animate-word-pop font-bold"
                      style={{
                        color,
                        animationDelay: `${delayMs}ms`,
                        textShadow: '0 1px 3px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.65)',
                      }}
                    >
                      {seg.value}
                    </span>
                  );
                })}
              </React.Fragment>
            );
          })}
        </p>
      )}
    </div>
  );
};
