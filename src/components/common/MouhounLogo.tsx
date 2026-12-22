import React, { useId } from 'react';

interface MouhounLogoProps {
  /** Compact height in pixels (default 30 for mobile header, 36 for desktop) */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Signature calligraphique artistique « Mouhoun » :
 * - Zéro fond noir : posé directement sur fond clair en dégradé Bleu Royal profond -> Saphir
 * - Initiale « M » dessinée à la plume (tracé vectoriel unique difficile à reproduire)
 *   dont la boucle inférieure se prolonge en vague de fleuve (le fleuve Mouhoun) avec goutte d'eau saphir
 * - Lettres « ouhoun » en calligraphie fluide serrée, parfaitement compacte sur téléphone
 */
export const MouhounLogo: React.FC<MouhounLogoProps> = ({
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `mouhoun-royal-${uid}`;
  const gradWave = `mouhoun-wave-${uid}`;

  const dimensions =
    size === 'sm'
      ? 'h-7 w-auto'
      : size === 'lg'
        ? 'h-10 w-auto'
        : 'h-8 sm:h-9 w-auto';

  return (
    <svg
      viewBox="0 0 186 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mouhoun"
      className={`${dimensions} select-none shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradMain} x1="0" y1="4" x2="180" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00358E" />
          <stop offset="48%" stopColor="#0056D2" />
          <stop offset="100%" stopColor="#1E7BFF" />
        </linearGradient>
        <linearGradient id={gradWave} x1="8" y1="36" x2="178" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0056D2" />
          <stop offset="60%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>

      {/* Monogramme artistique "M" calligraphié à la plume (arabesque d'entrée + double arche + trait d'union vers le fleuve) */}
      <path
        d="M5 33 C 9 20, 14 7, 21 6 C 25 5.5, 25 14, 21 26 C 25 15, 32 6, 39 6.5 C 43 7, 42 15, 38 25 C 42 16, 48 9, 53 10.5 C 56 11.5, 54 20, 50 28 C 48.5 31, 51 33.5, 55 32.5"
        stroke={`url(#${gradMain})`}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Contre-courbe fine calligraphique (signature d'artiste sur la 1ère arche du M) */}
      <path
        d="M9 14 C 13 6, 22 2, 28 5"
        stroke={`url(#${gradWave})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Corps calligraphié serré « ouhoun » intégré dans la continuité du M */}
      <text
        x="52"
        y="31"
        fill={`url(#${gradMain})`}
        style={{
          fontFamily: "'Pacifico', 'Great Vibes', 'Brush Script MT', cursive",
          fontSize: '26.5px',
          letterSpacing: '-0.8px',
        }}
      >
        ouhoun
      </text>

      {/* Vague signature du fleuve Mouhoun (trait calligraphique effilé en dessous) */}
      <path
        d="M12 40.5 C 48 34.5, 92 45.5, 138 38.5 C 154 36.2, 166 36.5, 174 38.2"
        stroke={`url(#${gradWave})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M28 43.2 C 66 39.2, 108 46.2, 152 41.2"
        stroke={`url(#${gradWave})`}
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Goutte d'eau saphir signature en fin de courbe */}
      <path
        d="M178.5 33.5 C 178.5 33.5, 182.2 37.6, 182.2 39.6 C 182.2 41.6, 180.5 43.1, 178.5 43.1 C 176.5 43.1, 174.8 41.6, 174.8 39.6 C 174.8 37.6, 178.5 33.5, 178.5 33.5 Z"
        fill={`url(#${gradWave})`}
      />
    </svg>
  );
};

export default MouhounLogo;
