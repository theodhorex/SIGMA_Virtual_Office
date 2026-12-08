# Virtual Office

A multiplayer 2D virtual office platform built with **Next.js (App Router)**, **Phaser 3**, **Socket.IO**, **LiveKit**, and **PostgreSQL / Prisma**. Designed for persistent remote collaboration with spatial proximity audio/video, private meeting zones, customizable 2D floor plans, and pixel-art workspaces.

---

## Architecture

The repository is organized as a `pnpm` monorepo:

| Package / App | Responsibility |
| --- | --- |
| `apps/web` | Next.js 15 frontend, REST APIs, Phaser 3 2D office renderer, Studio room editor, and LiveKit meeting rooms |
| `apps/realtime` | Standalone Socket.IO server for player movement validation, presence sync, 60s reconnect grace, 30s wave TTL, zone locks, and room chat |
| `packages/domain` | Pure business logic for movement/collision, proximity audio/video hysteresis, economy ledger, and unit tests |
| `packages/db` | Prisma ORM schema, migrations, and seed script (`44x29` Main Lobby, Meeting Hall, and role accounts) |
| `packages/shared` | Shared Zod schemas, TypeScript types, and constants across web and realtime services |

---

## Key Features

### 2D Virtual Office (`/office`)
- **Spatial Navigation & Mechanics:** `WASD` / arrow keys and double-click BFS pathfinding, camera drag-pan (`L` / `Ctrl+L` to center), `Ctrl+D` walk to desk, Go-kart (`Shift`), Ghost mode (`Ctrl+G`), and automatic sitting facing desks or lounge orientation.
- **HD 2x Pixel-Art World:** Custom-drawn `64x64` pixel-art tiles, furniture, animated koi pond, private room doors with audio/animation, and 4-direction layered avatars.
- **Proximity Audio/Video & Privacy:** Server-validated proximity evaluation (hysteresis, `away`/`busy`/`dnd` cutoff, private & meeting room isolation, locked room knock/admit, team area full-hear toggle, private desk isolation, and Spotlight broadcast) backed by `OfficeMediaController` (LiveKit).
- **Collaboration & Social:** Room-scoped channels, DMs, threads, nearby chat (`/`), `Wave` / `Meet` / `Go To`, personal desks with notes, calendar reminders with Smart Status, collaborative whiteboard, and built-in board games.

### Studio Layout Maker (`/studio`)
- **Pixel-Art Room Catalog:** 57 placeable items across furniture, decor, interactive objects, tiles, walls, and zones with live pixel-art previews.
- **Custom Colors & Blueprint Mode:** Per-tile and per-object custom color tinting alongside a toggleable architectural blueprint view.
- **Editor Workflow:** Single-source tool state, 5-way deselection (`Esc`, right-click, re-click catalog item, Select button, empty click), green/red placement ghost previews, `Q` rotation, `Space + drag` pan, and in-memory **Preview** mode with avatar collision.
- **Template Presets & Layout Maker:** 7 validated preset templates (*Kosong*, *Startup Kecil*, *Open Office*, *Fokus & Privat*, *Hybrid*, *Kelas / Lab*, *Co-working Santai*) with gallery previews, plus pure layout-maker primitives for rectangle room creation, auto-walls, flood-fill reachability validation, JSON export, and command-based Undo/Redo.

### Video Meetings & Governance (`/meet/[code]`, `/events`, `/meetings`)
- **Pre-join & LiveKit Rooms:** Device selector, screen sharing, recording, background music, meeting notes, and host controls.
- **Guest Access Policies:** Admin-configurable office settings (`GET/PATCH /api/office/settings`) supporting `REQUEST` (lobby approval), `LINK_ONLY` (direct admit via link), and `CLOSED`.
- **Security & Session Hygiene:** `httpOnly` cookie authentication with bcrypt, 24-hour sliding idle logout, role-based access (`ADMIN`, `MAPMAKER`, `MODERATOR`, `MEMBER`, `GUEST`), and HTTP security headers.

---

## Local Development

### Option 1: Docker Compose (Recommended)
Includes PostgreSQL, LiveKit server (`--dev`), Web app, and Realtime server:

```bash
cp .env.example .env
docker compose up --build
```

### Option 2: Local Node / pnpm (with PostgreSQL running)

```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Web application: `http://localhost:3000`
- Realtime server: `http://localhost:3001`

---

## Verification Commands

```bash
pnpm typecheck   # TypeScript type checking across all packages
pnpm lint        # ESLint & Next.js lint checks
pnpm test        # Vitest unit & API route tests across workspaces
pnpm build       # Production build for all packages and apps
```
