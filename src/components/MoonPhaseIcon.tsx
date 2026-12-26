import { useId } from 'react';
import { buildMoonLitPath } from '../utils/moon';

interface MoonPhaseIconProps {
  /** Normalized lunar phase 0..1 */
  phase: number;
  size?: number;
  className?: string;
}

/**
 * Renders a realistic, mathematically accurate lunar phase SVG disc
 * with subtle maria/craters, earthshine dark side, and warm moonlight rim.
 */
export function MoonPhaseIcon({ phase, size = 46, className }: MoonPhaseIconProps) {
  const litPath = buildMoonLitPath(phase, 50, 50, 40);
  const instanceId = useId().replace(/:/g, '');
  const uid = `moon-${instanceId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="65%" stopColor="#F0CF79" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F0CF79" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-lit`} cx="42%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#FFF8DF" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#D7BA6B" stopOpacity="0.08" />
        </radialGradient>
        <radialGradient id={`${uid}-surface`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#f3eee0" />
          <stop offset="60%" stopColor="#bcb8aa" />
          <stop offset="100%" stopColor="#696a62" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>

      {/* Soft halo glow */}
      <circle cx="50" cy="50" r="49" fill={`url(#${uid}-glow)`} />

      {/* Dark side with subtle earthshine */}
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="#17251f"
        stroke="rgba(228,188,91,0.3)"
        strokeWidth="1.4"
      />

      {/* NASA/Three.js lunar surface texture, clipped to the computed phase */}
      {litPath && (
        <g clipPath={`url(#${uid}-clip)`}>
          <path d={litPath} fill={`url(#${uid}-surface)`} />
          <image
            href="/moon-phases/moon-texture.jpg"
            x="10"
            y="10"
            width="80"
            height="80"
            preserveAspectRatio="xMidYMid slice"
            opacity="0.72"
            style={{ mixBlendMode: 'multiply' }}
            clipPath={`url(#${uid}-clip)`}
          />
          <path d={litPath} fill={`url(#${uid}-lit)`} />
        </g>
      )}
    </svg>
  );
}
