# GPS Tracker - Dashboard

Web dashboard that reads location sessions from Firebase Firestore and displays them as cards with speed, distance, duration, and an interactive Google Map trace.

## Purpose

Visualize the tracking sessions created by the GPS Tracker mobile app. Each session is a group of Firestore `locations` documents sharing the same `guid`/`trackingId`. The dashboard shows a list of sessions and lets the user open a map modal with the route colored by speed.

## Repository

- **Path**: `/data/OpenBot/Agents/agent-6a96c86c-8a55-4b2c-85bb-8673d4281200/gpstrackerdashboard`
- **Remote**: `https://github.com/wernerjr/gpstrackerdashboard`
- **Type**: Next.js 15 App Router
- **Primary language**: TypeScript

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15.0.3 (App Router) |
| UI library | React 18.2 |
| Styling | Tailwind CSS 3.4 + `tailwind-scrollbar` |
| Maps | Google Maps via `@react-google-maps/api` |
| Backend | Firebase 11 Firestore |
| Icons | SVG assets in `public/` |

## Entry points

- `src/app/layout.tsx` - Root layout, registers service worker.
- `src/app/page.tsx` - Dashboard page; loads Google Maps script and renders `TrackingSessions`.
- `public/service-worker.js` - On install calls `skipWaiting`; on activate calls `clients.claim`. Does not cache routes.

## Project structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout, metadata, service worker registration
│   ├── page.tsx                # Dashboard page with Google Maps LoadScript
│   └── globals.css             # Tailwind base + custom scrollbar styles
├── components/
│   ├── Header.tsx              # Dashboard header
│   ├── TrackingSessions.tsx    # Fetch Firestore locations, build session list
│   ├── TrackingSessionsWrapper.tsx # Client wrapper (currently unused by page)
│   ├── SessionCard.tsx         # Session summary card
│   ├── LocationCard.tsx        # Not imported by any file in src/
│   ├── MapComponent.tsx        # Google Map with colored speed polylines
│   ├── MapModal.tsx            # Modal wrapper for MapComponent
│   └── Loading.tsx             # Loading spinner
├── lib/
│   └── firebase.ts             # Firebase app + Firestore init
├── types/
│   └── location.ts             # LocationRecord, TrackingSession
├── utils/
│   └── format.ts               # formatDistance, formatSpeed, formatDate, formatDuration
├── next.config.js              # Next.js config
├── tailwind.config.ts          # Tailwind theme + custom primary palette
└── tsconfig.json               # Path alias `@/*` → `./src/*`
```

## Data model

### Firestore document (read from `locations` collection)

```ts
interface LocationRecord {
  guid: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number;        // km/h
  timestamp: number;    // epoch ms
  trackingId: string | null;
}
```

### Derived session (`TrackingSession`)

```ts
interface TrackingSession {
  locations: LocationRecord[];
  startTime: number;
  endTime: number;
  distance: number;     // meters
  maxSpeed: number;     // km/h
  averageSpeed: number; // km/h
}
```

Sessions are computed in `TrackingSessions.tsx` by grouping records by `trackingId || guid`, sorting each group by timestamp, and calculating cumulative haversine distance and speed statistics.

## Configuration

Environment variables (`.env.local`):

```bash
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=      # required by LoadScript
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=      # required
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## User flows

### View sessions

1. `page.tsx` mounts `LoadScript` with the Google Maps API key.
2. `TrackingSessions` queries Firestore `locations` ordered by `timestamp desc`.
3. Records are grouped into sessions and rendered as `SessionCard`s in a responsive grid.

### Open session map

1. User clicks a `SessionCard`.
2. `MapModal` opens with `MapComponent`.
3. `MapComponent` centers the map on the route bounds and draws:
   - Start marker (green circle).
   - End marker (red circle).
   - Per-segment polylines colored by speed relative to the session's maximum speed.
   - A speed legend.

## Formatting conventions

`src/utils/format.ts`:

- Distance < 1 km → `Xm`; ≥ 1 km → `X.XXkm`.
- Speed → `X.X km/h`.
- Date → `DD/MM/YYYY HH:mm` (pt-BR).
- Duration → `Xh Ymin Zs` (omits zero parts).

## Map styling

`MapComponent` applies a dark custom map style and disables default controls (`mapTypeControl`, `streetViewControl`, `fullscreenControl`, `zoomControl`).

## Available scripts

```bash
npm run dev        # Next.js dev server on localhost:3000
npm run dev:clean  # Remove .next and start dev (PowerShell command)
npm run build      # Production build
npm start          # Start production server
npm run lint       # ESLint
```

## Assumptions and open questions

- The dashboard expects the same Firestore project and `locations` collection as the mobile app.
- `trackingId` is preferred over `guid` for session grouping; if absent, `guid` is used.
- No authentication or authorization is implemented; it relies on the mobile app's Firestore rules.
- The page is a client component (`'use client'`) because it depends on the Google Maps browser API and Firestore client SDK.
- `TrackingSessionsWrapper` exists but is not currently imported by `page.tsx`. The source does not say why.
