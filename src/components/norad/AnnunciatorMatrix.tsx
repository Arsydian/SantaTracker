/**
 * Iconic 1960s 3x4 backlit Apollo-style Status & Annunciator Matrix for NORAD Station 04.
 * Tiles indicate live ADS-B, Weather, Sleigh status, Rudolph Beacon, Tape Deck activity,
 * Proximity Alert, Wall Lock, Fullscreen, Test Flight, and a blinking clickable SETTINGS tile.
 */

import type { FeedStatus } from '../../hooks/useFlights';
import type { SleighConditionVerdict } from '../../lib/weather';
import type { MissionPhase } from '../../types/telemetry';
import { RivetedPlaque, SlottedScrew } from './RivetedPlaque';

interface AnnunciatorMatrixProps {
  flightStatus: FeedStatus;
  weatherStatus: 'loading' | 'live' | 'error';
  autoTrack: boolean;
  onToggleAutoTrack: () => void;
  phase: MissionPhase;
  isSimulated: boolean;
  rudolphVerdict: SleighConditionVerdict;
  tapePlaying: boolean;
  inboundAlert: boolean;
  wallMode: boolean;
  onToggleWallMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  testFlightEnabled: boolean;
  onToggleTestFlight: () => void;
  onOpenSettings: () => void;
}

type TileTone = 'dim' | 'amber' | 'green' | 'red' | 'settings';

interface AnnunciatorTileSpec {
  id: string;
  line1: string;
  line2: string;
  tone: TileTone;
  blink?: boolean;
  onClick?: () => void;
  title?: string;
}

const TONE_STYLES: Record<TileTone, { bg: string; text: string; shadow: string }> = {
  dim: {
    bg: 'radial-gradient(circle at 50% 45%, #8f8a7c 0%, #686459 75%, #4b4840 100%)',
    text: '#1c1b18',
    shadow: 'inset 0 0 8px rgba(0,0,0,0.45)',
  },
  amber: {
    bg: 'radial-gradient(circle at 50% 45%, #fff0c2 0%, #f6c470 58%, #ca8633 100%)',
    text: '#1a1207',
    shadow: 'inset 0 0 12px rgba(255,235,170,0.5), 0 0 10px rgba(245, 158, 11, 0.45)',
  },
  green: {
    bg: 'radial-gradient(circle at 50% 45%, #ecfccb 0%, #a3e686 60%, #5da157 100%)',
    text: '#0f2213',
    shadow: 'inset 0 0 12px rgba(220,252,231,0.5), 0 0 12px rgba(134, 239, 172, 0.5)',
  },
  red: {
    bg: 'radial-gradient(circle at 50% 45%, #fecaca 0%, #f87171 58%, #b91c1c 100%)',
    text: '#290707',
    shadow: 'inset 0 0 12px rgba(254,202,202,0.45), 0 0 12px rgba(239, 68, 68, 0.58)',
  },
  settings: {
    bg: 'radial-gradient(circle at 50% 45%, #fef3c7 0%, #fbbf24 58%, #d97706 100%)',
    text: '#1e1204',
    shadow: 'inset 0 0 14px rgba(255,243,199,0.65), 0 0 14px rgba(251, 191, 36, 0.72)',
  },
};

/**
 * Renders the 3-column by 4-row Apollo annunciator grid matching the reference console.
 */
export function AnnunciatorMatrix({
  flightStatus,
  weatherStatus,
  autoTrack,
  onToggleAutoTrack,
  phase,
  isSimulated,
  rudolphVerdict,
  tapePlaying,
  inboundAlert,
  wallMode,
  onToggleWallMode,
  isFullscreen,
  onToggleFullscreen,
  testFlightEnabled,
  onToggleTestFlight,
  onOpenSettings,
}: AnnunciatorMatrixProps) {
  const tiles: AnnunciatorTileSpec[] = [
    {
      id: 'adsb',
      line1: 'ADS-B',
      line2:
        flightStatus === 'live'
          ? 'LIVE'
          : flightStatus === 'loading'
            ? 'SYNCING'
            : flightStatus === 'stale'
              ? 'STALE'
              : 'OFFLINE',
      tone:
        flightStatus === 'live'
          ? 'green'
          : flightStatus === 'error'
            ? 'red'
            : 'amber',
    },
    {
      id: 'wx',
      line1: 'WX',
      line2:
        weatherStatus === 'live'
          ? 'LINK'
          : weatherStatus === 'loading'
            ? 'SYNC'
            : 'OFFLINE',
      tone:
        weatherStatus === 'live'
          ? 'amber'
          : weatherStatus === 'error'
            ? 'red'
            : 'dim',
    },
    {
      id: 'autotrack',
      line1: 'AUTO',
      line2: 'TRACK',
      tone: autoTrack ? 'amber' : 'dim',
      onClick: onToggleAutoTrack,
      title: 'Toggle automatic closest radar target lock',
    },
    {
      id: 'sleigh',
      line1: 'SLEIGH',
      line2:
        phase === 'airborne' ? (isSimulated ? 'SIM AIR' : 'AIRBORNE') : phase === 'complete' ? 'DONE' : 'STBY',
      tone: phase === 'airborne' ? 'green' : 'amber',
    },
    {
      id: 'rudolph',
      line1: 'RUDOLPH',
      line2: rudolphVerdict.status === 'RUDOLPH REQ' ? 'BEACON' : rudolphVerdict.status,
      tone:
        rudolphVerdict.tone === 'red'
          ? 'red'
          : rudolphVerdict.tone === 'amber'
            ? 'amber'
            : 'dim',
    },
    {
      id: 'tape',
      line1: 'TAPE',
      line2: tapePlaying ? 'ACTIVE' : 'STANDBY',
      tone: tapePlaying ? 'amber' : 'dim',
    },
    {
      id: 'inbound',
      line1: 'INBOUND',
      line2: 'ALERT',
      tone: inboundAlert ? 'red' : 'dim',
      blink: inboundAlert,
    },
    {
      id: 'wall',
      line1: 'WALL',
      line2: 'LOCK',
      tone: wallMode ? 'amber' : 'dim',
      onClick: onToggleWallMode,
      title: 'Toggle Wall Monitor Kiosk Mode (W)',
    },
    {
      id: 'fullscreen',
      line1: 'FULL',
      line2: 'SCREEN',
      tone: isFullscreen ? 'amber' : 'dim',
      onClick: onToggleFullscreen,
      title: 'Toggle Browser Fullscreen (F)',
    },
    {
      id: 'sysgo',
      line1: 'SYSTEM',
      line2: flightStatus === 'error' && weatherStatus === 'error' ? 'CHECK' : 'READY',
      tone: flightStatus === 'error' && weatherStatus === 'error' ? 'amber' : 'green',
    },
    {
      id: 'testflight',
      line1: 'TEST',
      line2: 'FLIGHT',
      tone: testFlightEnabled ? 'amber' : 'dim',
      onClick: onToggleTestFlight,
      title: 'Toggle simulated Christmas Eve airborne test flight',
    },
    {
      id: 'settings',
      line1: 'OPEN',
      line2: 'SETTINGS',
      tone: 'settings',
      blink: true,
      onClick: onOpenSettings,
      title: 'Open Station Calibration & Settings Drawer (S)',
    },
  ];

  return (
    <section className="norad-bay relative w-full h-full px-5 pt-3 pb-4 flex flex-col justify-between select-none">
      <SlottedScrew angle={-24} className="absolute top-2.5 left-2.5" />
      <SlottedScrew angle={42} className="absolute top-2.5 right-2.5" />
      <SlottedScrew angle={14} className="absolute bottom-2.5 left-2.5" />
      <SlottedScrew angle={-52} className="absolute bottom-2.5 right-2.5" />

      <div className="flex justify-center">
        <RivetedPlaque text="STATUS & ANNUNCIATOR MATRIX" />
      </div>

      {/* Thick dark recessed 3x4 housing */}
      <div
        className="mt-2 flex-1 rounded-[5px] bg-[#191d1b] p-[7px] border-2 border-[#3c443f] grid grid-cols-3 grid-rows-4 gap-[6px]"
        style={{
          boxShadow:
            'inset 0 4px 10px rgba(0,0,0,0.92), 0 4px 12px rgba(0,0,0,0.45)',
        }}
      >
        {tiles.map((tile) => {
          const style = TONE_STYLES[tile.tone];
          const clickable = Boolean(tile.onClick);
          const Tag = clickable ? 'button' : 'div';
          return (
            <Tag
              key={tile.id}
              {...(clickable
                ? { type: 'button' as const, onClick: tile.onClick, title: tile.title }
                : { title: tile.title })}
              className={`relative rounded-[3px] border border-black/85 flex flex-col items-center justify-center px-1 text-center transition-transform ${
                clickable
                  ? 'cursor-pointer hover:brightness-105 active:translate-y-[1px]'
                  : ''
              } ${tile.blink ? 'animate-annunciator-blink' : ''}`}
              style={{
                background: style.bg,
                boxShadow: `${style.shadow}, inset 0 0 0 2px rgba(0,0,0,0.22)`,
              }}
            >
              <span
                className="font-display text-[13px] font-extrabold tracking-[0.04em] uppercase leading-[1.1]"
                style={{ color: style.text }}
              >
                {tile.line1}
              </span>
              <span
                className="font-display text-[13px] font-extrabold tracking-[0.04em] uppercase leading-[1.1]"
                style={{ color: style.text }}
              >
                {tile.line2}
              </span>
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
