# NORAD-66 • Santa & Airspace Telemetry Console

![Version](https://img.shields.io/badge/version-0.2.0-4ade80?style=flat-square&labelColor=101418)
![Platform](https://img.shields.io/badge/deploy-Cloudflare%20Workers-f59e0b?style=flat-square&labelColor=101418)

An animated, full-screen (`16:9` 1080p/4K) desktop and wall-monitor Santa Tracker styled after a photorealistic 1960s NORAD/NASA telemetry station, powered by live ADS-B aircraft tracking, real-time local weather, and Cloudflare Workers.

## Features

- **5 Animated Console Screens:**
  1. **Mission Countdown & Delivery Clock** — Glowing Nixie tube T-minus clock, Flight Director Go/No-Go lamp bank, global midnight schedule, and live **Local Rooftop & Chimney Weather Check** via Open-Meteo.
  2. **Local Sector PPI Radar** — 60 fps rotating phosphor sweep radar centered on your Lat/Lon displaying **real live ADS-B flights** (`airplanes.live` with `adsb.lol` fallback), rotary range selector (`25 / 50 / 100 / 250 NM`), click-to-lock & Wall Mode auto-spotlight telemetry, and live CAPCOM dispatch log. *(Prior to Christmas Eve, displays live aircraft only unless Diagnostics Test Flight is enabled.)*
  3. **Global Flight Path & Altitude Telemetry** — World trajectory map with real-time solar day/night terminator, altitude profile (`FL000–FL450`), Nixie delivery counter, and upcoming sector waypoints.
  4. **Reindeer Biometrics Monitor** — Clickable 9-reindeer formation matrix, live scrolling Canvas ECG & Thrust oscilloscope, analog vitals meters, and fuel/nutrition reserve gauges.
  5. **Secure Comms Tape Deck (Model RT-66)** — Animated dual aluminum tape reels, backlit TEAC stereo VU meters, analog transport controls, and continuous YouTube Music playlist playback that never interrupts during Wall Monitor cycling.
- **4 Switchable Themes:** `NORAD-66` (default 3D hardware), `Modern Mission Control`, `Cozy North Pole`, and `Silent Night Tech` (frosted twilight glass + falling snow).
- **Wall Monitor Mode:** Configurable auto-cycle interval, per-screen rotation checklist (automatically defaulting to Countdown + Local Radar prior to Christmas Eve, and all 5 screens once airborne), idle cursor/chrome auto-hide, Screen Wake Lock, and toggleable OLED burn-in pixel shift.
- **CRT Patina & Extras:** Toggleable scanlines, phosphor bloom, glass glare, vignette, bottom 1960s Teletype Dispatch Strip, and toggleable **Santa Inbound Proximity Interrupt**.
- **TV & Kiosk Sync:** Shareable configuration URLs (`?cfg=...&mode=wall`) plus browser-native casting and fullscreen support.

## Local Development

```bash
npm install
```

Run the frontend Vite dev server (proxies `/api/*` to `http://127.0.0.1:8787`):

```bash
# Terminal 1: Local Cloudflare Worker (/api/flights, /api/weather, /api/health)
npm run cf:dev

# Terminal 2: Vite frontend with HMR
npm run dev
```

Or build once and preview the full Worker + Static Assets bundle locally:

```bash
npm run build
npx wrangler dev
```

### Verification Commands

```bash
npm test       # Run Vitest unit tests
npm run typecheck
npm run lint
npm run build
```

## Deploying to Cloudflare Workers (GitHub Sync)

This project uses **Cloudflare Workers with Static Assets** (`wrangler.jsonc`). No API keys or environment secrets are required.

1. Push this repository to GitHub (`Arsydian/SantaTracker`).
2. In the Cloudflare Dashboard, go to **Workers & Pages → Create → Workers → Connect to Git**.
3. Select the `SantaTracker` repository and configure:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
4. Every push to `main` automatically builds `dist/` and deploys both the SPA and `/api/*` proxy routes.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` – `5` | Switch between Console Screens 01–05 |
| `W` | Toggle Wall Monitor Auto-Cycle Mode |
| `F` | Toggle Fullscreen |
| `S` | Open / Close Calibration Settings Drawer |
| `Space` | Play / Pause Tape Deck (when a playlist is loaded) |
| `Esc` | Close Settings Drawer |
