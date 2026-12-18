/**
 * Fixed asymmetric moonlit snowbank drifts anchored to the bottom-left and bottom-right
 * corners of the viewport when `Silent Night Tech` is active (ported from PhnxLabsDash).
 */

/**
 * Renders sculpted multi-layer snowdrifts in the lower viewport corners behind interactive chrome.
 */
export function SnowDriftsOverlay() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-end justify-between overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Bottom-left sculpted corner snowbank */}
      <svg
        width="420"
        height="96"
        viewBox="0 0 420 96"
        className="block h-[68px] w-[240px] shrink-0 sm:h-[92px] sm:w-[400px]"
        aria-hidden="true"
      >
        <title>Bottom-left winter snow drift</title>
        <defs>
          <linearGradient id="drift-left-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d4e6fa" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#6c94be" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="drift-left-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4f9ff" stopOpacity="0.9" />
            <stop offset="65%" stopColor="#cde1f7" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#94b8df" stopOpacity="0.52" />
          </linearGradient>
        </defs>
        <path
          d="M 0,24 Q 72,22 146,50 Q 222,76 312,86 Q 368,91 416,96 L 0,96 Z"
          fill="#8eb4dc"
          fillOpacity="0.26"
        />
        <path
          d="M 0,40 Q 56,34 114,56 Q 178,79 258,84 Q 318,88 372,96 L 0,96 Z"
          fill="url(#drift-left-mid)"
        />
        <path
          d="M 0,56 Q 38,50 86,66 Q 138,82 198,84 Q 254,85 316,96 L 0,96 Z"
          fill="url(#drift-left-front)"
        />
        <path
          d="M 0,56 Q 38,50 86,66 Q 138,82 198,84 Q 248,85 304,94"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.2"
          strokeOpacity="0.7"
        />
        <circle cx="28" cy="68" r="1.1" fill="#ffffff" fillOpacity="0.75" />
        <circle cx="64" cy="76" r="0.9" fill="#ffffff" fillOpacity="0.6" />
        <circle cx="118" cy="84" r="1" fill="#e0efff" fillOpacity="0.55" />
      </svg>

      {/* Bottom-right asymmetric corner snowbank */}
      <svg
        width="440"
        height="104"
        viewBox="0 0 440 104"
        className="block h-[72px] w-[250px] shrink-0 sm:h-[98px] sm:w-[420px]"
        aria-hidden="true"
      >
        <title>Bottom-right winter snow drift</title>
        <defs>
          <linearGradient id="drift-right-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d8e9fc" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#6c94be" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="drift-right-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f6faff" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#cde1f7" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#94b8df" stopOpacity="0.52" />
          </linearGradient>
        </defs>
        <path
          d="M 440,20 Q 360,26 286,58 Q 204,88 110,94 Q 56,98 16,104 L 440,104 Z"
          fill="#8eb4dc"
          fillOpacity="0.26"
        />
        <path
          d="M 440,38 Q 374,36 310,64 Q 238,90 156,93 Q 102,95 54,104 L 440,104 Z"
          fill="url(#drift-right-mid)"
        />
        <path
          d="M 440,56 Q 394,52 342,72 Q 282,92 214,93 Q 158,94 102,104 L 440,104 Z"
          fill="url(#drift-right-front)"
        />
        <path
          d="M 440,56 Q 394,52 342,72 Q 282,92 214,93 Q 164,94 114,102"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.2"
          strokeOpacity="0.72"
        />
        <circle cx="406" cy="70" r="1.2" fill="#ffffff" fillOpacity="0.78" />
        <circle cx="364" cy="82" r="0.9" fill="#ffffff" fillOpacity="0.62" />
        <circle cx="304" cy="92" r="1" fill="#e0efff" fillOpacity="0.55" />
      </svg>
    </div>
  );
}
