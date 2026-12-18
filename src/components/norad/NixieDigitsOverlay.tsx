/**
 * Transparent glowing Nixie digit overlay positioned inside each real photographic
 * glass tube cylinder and colon bulb of `/textures/norad-station-04-plate.jpg`.
 */

interface NixieDigitsOverlayProps {
  value: string;
  /** Local pixel X centers for each character in `value`, aligned to the photo-plate bulbs. */
  slotXs: readonly number[];
  onClick?: () => void;
  title?: string;
}

/**
 * Renders luminous thin-wire Nixie One digits aligned inside individual photographic tubes.
 */
export function NixieDigitsOverlay({
  value,
  slotXs,
  onClick,
  title,
}: NixieDigitsOverlayProps) {
  const chars = value.split('');
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, title } : { title })}
      className={`relative w-full h-full select-none ${
        onClick ? 'cursor-pointer hover:brightness-110' : ''
      }`}
      style={{ mixBlendMode: 'screen' }}
    >
      {chars.map((ch, i) => {
        const isColon = ch === ':';
        const leftX = slotXs[i] ?? 0;
        return (
          <div
            key={`${i}-${isColon ? 'c' : 'd'}`}
            style={{ left: leftX }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            {!isColon && (
              <span
                aria-hidden="true"
                className="font-nixie text-[44px] font-normal leading-none text-[#5a260a]/25 select-none"
              >
                8
              </span>
            )}
            <span
              className={`font-nixie font-normal leading-none animate-nixie-breathe ${
                isColon
                  ? 'text-[36px] -translate-y-[2px]'
                  : 'absolute text-[44px] translate-y-[1px]'
              }`}
              style={{
                color: '#ffebd0',
                textShadow:
                  '0 0 3px #ffd08a, 0 0 10px #ff7a14, 0 0 20px rgba(255, 94, 0, 0.88)',
              }}
            >
              {ch}
            </span>
          </div>
        );
      })}
    </Tag>
  );
}
