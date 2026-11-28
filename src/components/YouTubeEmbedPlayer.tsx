import React from 'react';

interface YouTubeEmbedPlayerProps {
  videoId: string;
  startSeconds?: number;
}

export const YouTubeEmbedPlayer: React.FC<YouTubeEmbedPlayerProps> = ({
  videoId,
  startSeconds,
}) => {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  if (startSeconds && startSeconds > 0) {
    params.set('start', String(startSeconds));
  }

  const embedUrl = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-[240px] sm:w-[290px] max-w-full aspect-video rounded-lg overflow-hidden bg-black border border-white/25 shadow-lg my-0.5"
    >
      <iframe
        src={embedUrl}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
        className="w-full h-full border-0 block"
      />
    </div>
  );
};
