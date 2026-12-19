# NORAD-66 • Santa & Airspace Telemetry Console

![Version](https://img.shields.io/badge/version-1.5.0-4ade80?style=flat-square&labelColor=101418)
![Platform](https://img.shields.io/badge/deploy-Cloudflare%20Workers-f59e0b?style=flat-square&labelColor=101418)

An animated, single-page (`1920×1080` `contain`-scaled) desktop and wall-monitor Santa Tracker modeled after a photorealistic 1960s NORAD/NASA Station 04 seafoam-steel instrumentation console, powered by live ADS-B aircraft tracking, real-time Open-Meteo weather, and Cloudflare Workers.

## Features

- **Single-Page Photorealistic 1960s Console (`NORAD-66`):**
  - **Dual Recessed Nixie Tube Clocks:** Top-left clickable `UTC TIME / LOCAL TIME` Nixie bank and top-right `T-MINUS LAUNCH / FLYOVER ETA` countdown bank.
  - **PPI Radar Scope:** 60 fps rotating green P7 phosphor sweep radar centered on your Lat/Lon displaying **real live ADS-B flights** (`adsb.lol` / `AvioADSB` / `OpenSky` / `adsb.fi`, plus optional keyed `airplanes.live` & OAuth2 OpenSky feeds), corner white-faced `AZIMUTH` & `ALTITUDE` dials, and interactive fluted knobs (`GAIN`, `RANGE NM`, `SWEEP RATE`, `MIN ALT`). *(Prior to Christmas Eve, displays live aircraft only unless Diagnostics Test Flight is enabled.)*
  - **Curved 4:3 CRT Mercator World Map:** Accurate `world-atlas` Mercator projection with country borders, real-time solar day/night terminator, geodesic Santa trajectory, and Home Sector reticle.
  - **Simultaneous Telemetry & Surface Weather:** Dedicated digital strip windows always showing both `SLEIGH-01` and the locked/closest `TARGET` aircraft alongside 3 white-faced analog dials (`WIND`, `CLOUD`, `TEMP`).
  - **Signal Recording & Comms Audio Bay:** Twin spinning 3-window open reels, 4-digit mechanical tape counter, 5 tactile piano transport keys, fluted `VOLUME` knob, warm-cream TEAC `VU` meter, green CRT waveform oscilloscope, and perforated chrome `AUDIO MONITOR` speaker grille for continuous YouTube Music playlist playback.
  - **3×4 Apollo Annunciator Matrix:** Backlit tiles for live feed status, Rudolph Beacon assessment, `AUTO TRACK`, `WALL LOCK`, `FULL SCREEN`, `TEST FLIGHT`, and a **blinking `SETTINGS` tile** that opens the slide-over Calibration Drawer supporting all 4 active single-page themes: `NORAD-66`, `Cozy North Pole`, `Tech Telemetry`, and `Arsydian Silent Night`.
- **TV & Kiosk Mode:** Shareable configuration URLs (`?cfg=...&mode=wall`), Screen Wake Lock, idle cursor auto-hide, OLED burn-in pixel shift, and native browser casting/fullscreen.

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

This project uses **Cloudflare Workers with Static Assets** (`wrangler.jsonc`). No API keys or environment secrets are required for default operation. For all-day wall monitors, you may optionally configure Worker secrets (`ADSB_LOL_API_KEY`, `AIRPLANES_LIVE_API_KEY`, `AVIOADSB_API_KEY`, `OPENSKY_CLIENT_ID`, `OPENSKY_CLIENT_SECRET`) to raise upstream rate limits.

1. Push this repository to GitHub (`Arsydian/SantaTracker`).
2. In the Cloudflare Dashboard, go to **Workers & Pages → Create → Workers → Connect to Git**.
3. Select the `SantaTracker` repository and configure:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
4. Every push to `main` automatically builds `dist/` and deploys both the SPA and `/api/*` proxy routes.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `W` | Toggle Wall Monitor Kiosk Mode |
| `F` | Toggle Fullscreen |
| `S` | Open / Close Calibration Settings Drawer |
| `Space` | Play / Pause Tape Deck (when a playlist is loaded) |
| `Esc` | Close Settings Drawer |
