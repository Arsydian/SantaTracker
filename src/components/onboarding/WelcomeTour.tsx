/**
 * Three-card first-visit onboarding walkthrough highlighting live airspace tracking,
 * the four themed consoles & holiday light effects, and music/settings/TV wall mode.
 */

import { useEffect, useState } from 'react';

export const ONBOARDING_STORAGE_KEY = 'norad66.onboarding.v1';

interface TourCardSpec {
  id: string;
  eyebrow: string;
  icon: string;
  title: string;
  summary: string;
  bullets: string[];
}

const TOUR_CARDS: readonly TourCardSpec[] = [
  {
    id: 'tracker',
    eyebrow: '01 • LIVE TRACKING',
    icon: 'radar',
    title: 'Live Airspace & Santa Tracker',
    summary:
      'Real-time ADS-B aircraft telemetry and local weather centered on your coordinates, paired with a global route map and real-time solar terminator.',
    bullets: [
      'Before Christmas Eve, radar displays live air traffic only until launch.',
      'Toggle Test Flight anytime to preview airborne SLEIGH-01 tracking.',
      'SLEIGH-01 telemetry and your nearest locked radar target always display together.',
    ],
  },
  {
    id: 'themes',
    eyebrow: '02 • VISUAL THEMES',
    icon: 'palette',
    title: '4 Single-Page Themes & Holiday Effects',
    summary:
      'Switch instantly between four locked 16:9 console designs crafted for desktop monitors and big-screen TVs.',
    bullets: [
      'NORAD-66, Cozy North Pole, Tech Telemetry, and Arsydian Silent Night.',
      'Arsydian Silent Night features frosted windowpane glass, snowfall, and C9 lights.',
      'Pick Always On, Alternating, Chasing, Twinkle, Slow Fade, or Off light modes.',
    ],
  },
  {
    id: 'settings',
    eyebrow: '03 • SETUP & TV MODE',
    icon: 'tv',
    title: 'Music, Settings & TV Wall Mode',
    summary:
      'A default holiday YouTube Music playlist is pre-loaded and ready to play — customize everything else anytime from the Settings panel.',
    bullets: [
      'Press S or click the pulsing Settings button to configure your town or coordinates.',
      'Paste any public YouTube Music playlist URL to swap the soundtrack.',
      'Enable Wall Monitor mode and copy a shareable URL to sync straight to a TV.',
    ],
  },
];

interface WelcomeTourProps {
  open: boolean;
  onComplete: () => void;
  onOpenSettings: () => void;
}

/**
 * Checks whether the current browser has already completed or dismissed the welcome tour.
 */
export function hasSeenOnboarding(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'done';
  } catch {
    return true;
  }
}

/**
 * Marks the welcome tour as completed so it does not auto-open on subsequent visits.
 */
export function markOnboardingSeen(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
  } catch {
    // Ignore storage quota or private-browsing errors gracefully.
  }
}

/**
 * Renders the 3-card onboarding modal walkthrough centered over the console.
 */
export function WelcomeTour({ open, onComplete, onOpenSettings }: WelcomeTourProps) {
  const [step, setStep] = useState(0);

  // Reset back to card 1 each time the tour is opened or replayed.
  useEffect(() => {
    if (open) {
      setStep(0);
    }
  }, [open]);

  // Keyboard navigation: Esc dismisses, Left/Right moves between cards, Enter advances.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStep((s) => Math.min(TOUR_CARDS.length - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStep((s) => Math.max(0, s - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (step >= TOUR_CARDS.length - 1) {
          onComplete();
        } else {
          setStep((s) => s + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, step, onComplete]);

  if (!open) return null;

  const card = TOUR_CARDS[step];
  const isFirst = step === 0;
  const isLast = step === TOUR_CARDS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
    >
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/72 backdrop-blur-sm"
        onClick={onComplete}
        aria-hidden="true"
      />

      {/* Focused onboarding card */}
      <div
        key={card.id}
        className="animate-screen-in relative z-10 w-[min(34rem,94vw)] rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl"
        style={{
          background: 'var(--drawer-bg)',
          backdropFilter: 'blur(22px)',
          WebkitBackdropFilter: 'blur(22px)',
        }}
      >
        {/* Top row: Eyebrow + Step Counter + Skip */}
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-tech text-[10.5px] font-bold tracking-[0.16em] uppercase text-[var(--accent)]">
            {card.eyebrow}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
              {step + 1} / {TOUR_CARDS.length}
            </span>
            <button
              type="button"
              onClick={onComplete}
              className="font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Skip
            </button>
          </div>
        </div>

        {/* Icon + Title */}
        <div className="mt-4 flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-xl border border-[var(--accent)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)' }}
          >
            <span className="material-symbols-outlined text-[26px] text-[var(--accent)]">
              {card.icon}
            </span>
          </div>
          <h2
            id="welcome-tour-title"
            className="font-display text-[22px] font-extrabold leading-tight text-[var(--text-primary)]"
          >
            {card.title}
          </h2>
        </div>

        {/* Body description */}
        <p className="mt-3.5 text-[14px] leading-relaxed text-[var(--text-primary)]/90">
          {card.summary}
        </p>

        {/* Key feature bullets */}
        <ul className="mt-4 space-y-2 rounded-xl bg-black/30 border border-[var(--panel-border)] p-3.5">
          {card.bullets.map((line) => (
            <li
              key={line}
              className="flex items-start gap-2.5 text-[12.5px] leading-snug text-[var(--text-muted)]"
            >
              <span className="material-symbols-outlined text-[16px] text-[var(--phosphor)] shrink-0 mt-0.5">
                check_circle
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {/* Footer: Dots + Navigation buttons */}
        <div className="mt-5 flex items-center justify-between gap-3">
          {/* Step dots */}
          <div className="flex items-center gap-2" aria-label="Tour progress">
            {TOUR_CARDS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Go to card ${idx + 1}: ${item.title}`}
                onClick={() => setStep(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-6 bg-[var(--accent)]'
                    : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="tactile-btn px-3 py-1.5 rounded-lg bg-black/40 font-display text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--text-primary)] cursor-pointer"
              >
                Back
              </button>
            )}

            {isLast && (
              <button
                type="button"
                onClick={() => {
                  onComplete();
                  onOpenSettings();
                }}
                className="tactile-btn px-3 py-1.5 rounded-lg bg-black/45 font-display text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--text-primary)] cursor-pointer"
              >
                Open Settings
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onComplete();
                } else {
                  setStep((s) => s + 1);
                }
              }}
              className="tactile-btn px-4 py-1.5 rounded-lg bg-[var(--accent-soft)] border-[var(--accent)] font-display text-[11px] font-extrabold tracking-[0.08em] uppercase text-[var(--accent)] cursor-pointer"
            >
              {isLast ? 'Get Started' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
