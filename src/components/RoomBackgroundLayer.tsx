import React, { useEffect, useRef, useState } from 'react';
import { CUSTOM_ICONS } from '../constants/icons';

interface RoomBackgroundLayerProps {
  backgroundColor?: string;
}

/**
 * Locks the background artwork to the full non-keyboard viewport height so that
 * opening the mobile virtual keyboard while typing never shrinks or shifts the image.
 */
export const RoomBackgroundLayer: React.FC<RoomBackgroundLayerProps> = ({
  backgroundColor = '#000000',
}) => {
  const [lockedHeight, setLockedHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const lastWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 400
  );

  useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Only update locked height when width changes (rotation/desktop resize)
      // or when height grows (keyboard closed), never when virtual keyboard shrinks height.
      if (Math.abs(w - lastWidthRef.current) > 20 || h > lockedHeight) {
        lastWidthRef.current = w;
        setLockedHeight(h);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [lockedHeight]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 right-0 z-0 flex items-center justify-center overflow-hidden"
      style={{
        height: `${lockedHeight}px`,
        backgroundColor,
      }}
    >
      <img
        src={CUSTOM_ICONS.roomBackground}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain opacity-95 select-none"
      />
    </div>
  );
};
