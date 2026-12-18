/**
 * Photorealistic 1960s recessed rectangular Nixie tube readout with subtle anode mesh,
 * glowing orange-amber numerals, and silkscreened chassis label above the bezel.
 */

interface NixieWindowProps {
  label: string;
  value: string;
  width?: number;
  height?: number;
  onClick?: () => void;
  title?: string;
}

/**
 * Renders a recessed dark-glass Nixie digit window matching the NORAD Station 04 clock bays.
 */
export function NixieWindow({
  label,
  value,
  width = 276,
  height = 68,
  onClick,
  title,
}: NixieWindowProps) {
  const chars = value.split('');
  const Tag = onClick ? 'button' : 'div';

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <span className="font-display text-[13px] font-extrabold tracking-[0.09em] uppercase text-[#161c19] leading-none">
        {label}
      </span>

      <Tag
        {...(onClick ? { type: 'button' as const, onClick, title } : { title })}
        className={`relative rounded-[5px] p-[4px] border border-[#2f3532] ${
          onClick ? 'cursor-pointer hover:brightness-105 active:translate-y-[0.5px]' : ''
        }`}
        style={{
          width,
          height,
          background: 'linear-gradient(180deg, #5e6561 0%, #3d4340 48%, #282d2a 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.45), 0 3px 8px rgba(0,0,0,0.5)',
        }}
      >
        {/* Inner black recessed frame + smoked glass cavity */}
        <div
          className="relative w-full h-full rounded-[3px] border border-black overflow-hidden flex items-center justify-center px-2"
          style={{
            background:
              'radial-gradient(ellipse at 50% 55%, #1c1008 0%, #0d0805 68%, #050403 100%)',
            boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.95)',
          }}
        >
          {/* Subtle hexagonal anode mesh overlay */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.22]"
          >
            <defs>
              <pattern id="nixieHexMesh" width="8" height="7" patternUnits="userSpaceOnUse">
                <path
                  d="M0 3.5 L2 0 L6 0 L8 3.5 L6 7 L2 7 Z"
                  fill="none"
                  stroke="#9a6434"
                  strokeWidth="0.65"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#nixieHexMesh)" />
          </svg>

          {/* Individual Nixie character cells with subtle ghost cathode filaments */}
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            {chars.map((ch, i) => {
              const isColon = ch === ':';
              return (
                <div
                  key={`${i}-${isColon ? 'c' : 'd'}`}
                  className={`relative flex items-center justify-center h-full ${
                    isColon ? 'w-[14px]' : 'flex-1 border-r border-white/[0.04] last:border-r-0'
                  }`}
                >
                  {!isColon && (
                    <span
                      aria-hidden="true"
                      className="font-mono-tech text-[42px] font-medium leading-none text-[#5a2b0d]/25 select-none"
                    >
                      8
                    </span>
                  )}
                  <span
                    className={`absolute font-mono-tech leading-none animate-nixie-breathe ${
                      isColon ? 'text-[34px] font-bold -translate-y-[2px]' : 'text-[42px] font-semibold'
                    }`}
                    style={{
                      color: '#ffd9a0',
                      textShadow:
                        '0 0 4px #ffbe6b, 0 0 11px #ff7b14, 0 0 22px rgba(255, 110, 12, 0.72)',
                    }}
                  >
                    {ch}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Glass reflection streak */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 26%, transparent 45%)',
            }}
          />
        </div>
      </Tag>
    </div>
  );
}
