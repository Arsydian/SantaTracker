/**
 * Transparent glowing Nixie digit overlay positioned inside the real photographic
 * dark smoked-glass Nixie windows of `/textures/norad-station-04-plate.jpg`.
 */

interface NixieDigitsOverlayProps {
  value: string;
  onClick?: () => void;
  title?: string;
}

/**
 * Renders luminous orange-amber Nixie digits over the empty photographic Nixie glass cavity.
 */
export function NixieDigitsOverlay({ value, onClick, title }: NixieDigitsOverlayProps) {
  const chars = value.split('');
  const isLong = chars.length > 9;
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, title } : { title })}
      className={`relative w-full h-full flex items-center justify-center px-2 select-none ${
        onClick ? 'cursor-pointer hover:brightness-110' : ''
      }`}
      style={{ mixBlendMode: 'screen' }}
    >
      {chars.map((ch, i) => {
        const isColon = ch === ':';
        return (
          <div
            key={`${i}-${isColon ? 'c' : 'd'}`}
            className={`relative flex items-center justify-center h-full ${
              isColon ? (isLong ? 'w-[10px]' : 'w-[14px]') : 'flex-1'
            }`}
          >
            {!isColon && (
              <span
                aria-hidden="true"
                className={`font-mono-tech font-medium leading-none text-[#5a2b0d]/28 select-none ${
                  isLong ? 'text-[35px]' : 'text-[42px]'
                }`}
              >
                8
              </span>
            )}
            <span
              className={`absolute font-mono-tech leading-none animate-nixie-breathe ${
                isColon
                  ? `${isLong ? 'text-[28px]' : 'text-[34px]'} font-bold -translate-y-[2px]`
                  : `${isLong ? 'text-[35px]' : 'text-[42px]'} font-semibold`
              }`}
              style={{
                color: '#ffdfaa',
                textShadow:
                  '0 0 4px #ffbe6b, 0 0 11px #ff7b14, 0 0 22px rgba(255, 110, 12, 0.85)',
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
