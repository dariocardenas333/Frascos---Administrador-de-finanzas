import { Plus } from 'lucide-react';
import { useId } from 'react';
import type { JarIconId } from '../types';
import { JarIcon } from './JarIcon';

interface JarVisualProps {
  color: string;
  icon: JarIconId;
  /** 0 to 1 fill ratio representing visual liquid level inside the jar */
  fillRatio: number;
  size?: 'sm' | 'md' | 'lg';
  isNegative?: boolean;
}

const SIZE_MAP = {
  sm: { width: 46, height: 56, icon: 'w-3.5 h-3.5' },
  md: { width: 78, height: 92, icon: 'w-4 h-4' },
  lg: { width: 102, height: 120, icon: 'w-6 h-6' },
};

/**
 * Luminous 3D-inspired Mason jar SVG with colored outer glass glow,
 * elliptical liquid meniscus, and subtle engraved icon.
 */
export function JarVisual({ color, icon, fillRatio, size = 'md', isNegative = false }: JarVisualProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `jar_clip_${uid}`;
  const glowId = `jar_glow_${uid}`;
  const liquidGradId = `jar_liq_${uid}`;
  const glassGradId = `jar_glass_${uid}`;

  const dims = SIZE_MAP[size];
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const activeColor = isNegative ? '#FB7185' : color;

  // Jar interior vertical bounds in viewBox 0..96 x 0..112
  const topY = 36;
  const bottomY = 97;
  const usableHeight = bottomY - topY;
  const visualRatio = clamped > 0 ? Math.max(0.16, clamped * 0.86) : 0;
  const liquidTop = bottomY - usableHeight * visualRatio;

  return (
    <div
      className="relative flex items-center justify-center shrink-0 select-none"
      style={{ width: dims.width, height: dims.height }}
      aria-hidden="true"
    >
      {/* Soft radial ambient glow behind jar */}
      <div
        className="absolute inset-2 rounded-full blur-xl opacity-30 pointer-events-none"
        style={{ backgroundColor: activeColor }}
      />

      <svg viewBox="0 0 96 112" className="relative w-full h-full overflow-visible" fill="none">
        <defs>
          <clipPath id={clipId}>
            <path d="M22 36C22 31 26 27 32 27H64C70 27 74 31 74 36V84C74 93 66 99 56 99H40C30 99 22 93 22 84V36Z" />
          </clipPath>

          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={liquidGradId} x1="0" y1={liquidTop} x2="0" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={activeColor} stopOpacity="0.96" />
            <stop offset="100%" stopColor={activeColor} stopOpacity="0.58" />
          </linearGradient>

          <linearGradient id={glassGradId} x1="20" y1="24" x2="76" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={activeColor} stopOpacity="0.16" />
            <stop offset="50%" stopColor="#12151E" stopOpacity="0.22" />
            <stop offset="100%" stopColor={activeColor} stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Subtle floor ellipse shadow */}
        <ellipse cx="48" cy="103" rx="22" ry="4" fill={activeColor} fillOpacity="0.18" />

        {/* Jar body dark glass base */}
        <path
          d="M22 36C22 31 26 27 32 27H64C70 27 74 31 74 36V84C74 93 66 99 56 99H40C30 99 22 93 22 84V36Z"
          fill={`url(#${glassGradId})`}
        />

        {/* Luminous liquid cylinder */}
        {visualRatio > 0 && (
          <g clipPath={`url(#${clipId})`}>
            <rect x="20" y={liquidTop} width="56" height={102 - liquidTop} fill={`url(#${liquidGradId})`} />
            {/* Liquid top elliptical meniscus */}
            <ellipse
              cx="48"
              cy={liquidTop}
              rx="26"
              ry="6"
              fill={activeColor}
              fillOpacity="0.72"
            />
            <ellipse
              cx="48"
              cy={liquidTop}
              rx="26"
              ry="6"
              stroke="white"
              strokeOpacity="0.38"
              strokeWidth="0.9"
            />
            {/* Bottom curved rim glow */}
            <ellipse
              cx="48"
              cy="94"
              rx="24"
              ry="5"
              fill={activeColor}
              fillOpacity="0.45"
            />
          </g>
        )}

        {/* Glowing jar outline */}
        <path
          d="M28 24H68M24 31C22.2 33 21 36 21 39V84C21 94 29 101 40 101H56C67 101 75 94 75 84V39C75 36 73.8 33 72 31"
          stroke={activeColor}
          strokeOpacity="0.82"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
        />

        {/* Jar neck rings (threaded Mason lid rim) */}
        <ellipse
          cx="48"
          cy="15"
          rx="20"
          ry="5.2"
          fill="#0F131D"
          stroke={activeColor}
          strokeOpacity="0.85"
          strokeWidth="1.9"
        />
        <path
          d="M28 15V22C28 25.5 36.9 28 48 28C59.1 28 68 25.5 68 22V15"
          stroke={activeColor}
          strokeOpacity="0.65"
          strokeWidth="1.7"
        />
        <path
          d="M30 20.5C34 22.8 40.6 24 48 24C55.4 24 62 22.8 66 20.5"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Specular glass reflection */}
        <path
          d="M29 41V74"
          stroke="white"
          strokeOpacity="0.28"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M67 43V60"
          stroke="white"
          strokeOpacity="0.14"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      {/* Subtle engraved icon centered in upper jar */}
      <div
        className="absolute inset-0 flex items-center justify-center pt-1 pointer-events-none opacity-65"
        style={{ color: '#F2F4F8' }}
      >
        <JarIcon icon={icon} className={dims.icon} />
      </div>
    </div>
  );
}

export function AddJarVisual() {
  return (
    <div className="relative flex items-center justify-center w-[78px] h-[92px] shrink-0" aria-hidden="true">
      <svg viewBox="0 0 96 112" className="w-full h-full" fill="none">
        <ellipse
          cx="48"
          cy="15"
          rx="20"
          ry="5.2"
          stroke="#7C6DF0"
          strokeOpacity="0.65"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <path
          d="M28 15V22C28 25.5 36.9 28 48 28C59.1 28 68 25.5 68 22V15"
          stroke="#7C6DF0"
          strokeOpacity="0.45"
          strokeWidth="1.7"
          strokeDasharray="4 3"
        />
        <path
          d="M24 31C22.2 33 21 36 21 39V84C21 94 29 101 40 101H56C67 101 75 94 75 84V39C75 36 73.8 33 72 31"
          fill="rgba(124, 109, 240, 0.06)"
          stroke="#7C6DF0"
          strokeOpacity="0.65"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray="6 4"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pt-5 text-indigo-300">
        <Plus className="w-7 h-7" strokeWidth={2.2} />
      </div>
    </div>
  );
}
