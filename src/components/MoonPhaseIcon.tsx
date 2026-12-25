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
  const uid = `moon-${Math.round(phase * 1000)}`;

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
          <stop offset="0%" stopColor="#FFF8DF" />
          <stop offset="65%" stopColor="#F2DFAC" />
          <stop offset="100%" stopColor="#D7BA6B" />
        </radialGradient>
        <clipPath id={`${uid}-clip`}>
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>

      {/* Soft halo glow */}
      <circle cx="50" cy="50" r="49" fill={`url(#${uid}-glow)`} />

      {/* Dark side (subtle earthshine) */}
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="#1E312A"
        stroke="rgba(228,188,91,0.3)"
        strokeWidth="1.4"
      />

      {/* Illuminated terminator shape */}
      {litPath && (
        <g clipPath={`url(#${uid}-clip)`}>
          <path d={litPath} fill={`url(#${uid}-lit)`} />
          {/* Subtle lunar maria texture craters */}
          <circle cx="38" cy="36" r="8" fill="#BFA45B" opacity="0.16" />
          <circle cx="59" cy="44" r="10" fill="#BFA45B" opacity="0.14" />
          <circle cx="46" cy="64" r="6.5" fill="#BFA45B" opacity="0.15" />
          <circle cx="64" cy="28" r="4.5" fill="#BFA45B" opacity="0.12" />
          <circle cx="31" cy="55" r="5" fill="#BFA45B" opacity="0.12" />
        </g>
      )}
    </svg>
  );
}
