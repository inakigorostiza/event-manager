# Journey Map Tool

A two-part tool for defining customer journeys using a GA4-aligned event taxonomy:

1. **Web app** — Create and manage journeys, funnels, and events with fuzzy autocomplete for GA4 events
2. **Chrome extension** — Companion tool to capture journeys/events while browsing, with screenshot capability

## Prerequisites

- Node.js 18+
- npm 9+

## Setup

```bash
# Install all dependencies (uses npm workspaces)
npm install

# Set up the database
cd server
cp ../.env.example .env
npx prisma migrate dev --name init
npx tsx prisma/seed.ts
cd ..
```

## Running

### Start the API server

```bash
cd server
npm run dev
# Server runs at http://localhost:3001
```

### Start the web app (in a separate terminal)

```bash
cd web
npm run dev
# App runs at http://localhost:5173
```

### Build the Chrome extension

```bash
cd extension
npm run build
```

Then load in Chrome:
1. Go to `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `extension/dist` folder

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `file:./dev.db` | SQLite database path |
| `PORT` | `3001` | API server port |
| `UPLOAD_DIR` | `./uploads` | Screenshot upload directory |

## Project Structure

```
packages/shared/    — Shared types, enums, GA4 event catalog, validation
server/             — Express API + Prisma + SQLite
web/                — React + Vite + Tailwind web app
extension/          — Chrome extension (Manifest V3)
```

## Key Features

- **GA4 event autocomplete**: Fuzzy search across 40 pre-seeded GA4 events (Enhanced Measurement + Recommended)
- **Custom event library**: Save new custom events for reuse across journeys
- **Funnel builder**: Fixed-slot funnels with immutable event counts
- **Screenshot capture**: Drag-and-drop upload in web app, tab capture in Chrome extension
- **Drag-and-drop reorder**: Reorder journeys in the sidebar
- **Offline queue**: Chrome extension buffers events locally when the API is unreachable
- **snake_case enforcement**: Real-time input transformation for event and parameter names
- **Validation**: GA4 naming rules enforced (forbidden prefixes, max length)
